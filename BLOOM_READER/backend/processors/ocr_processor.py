"""OCR abstraction and Tesseract OCR provider implementation."""

from abc import ABC, abstractmethod
import os
from pathlib import Path
import shutil
import subprocess

from PIL import Image, ImageOps
import pytesseract
from pytesseract import Output, TesseractError, TesseractNotFoundError

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import OCRProcessingFailed, OCRUnavailable
from BLOOM_READER.backend.types import OCRResult


class OCRProvider(ABC):
    """Pluggable OCR provider interface (allows Tesseract or future cloud OCR)."""

    engine_name: str

    @abstractmethod
    def is_available(self) -> bool:
        """Return True if the OCR runtime is installed and ready."""

    @abstractmethod
    def available_languages(self) -> set[str]:
        """Return language codes supported by the active OCR runtime."""

    @abstractmethod
    def extract_text(self, image: Image.Image, *, language: str = "eng") -> OCRResult:
        """Perform OCR on a PIL image and return text plus optional confidence."""


class TesseractOCRProvider(OCRProvider):
    """Local Tesseract OCR provider using safe subprocess arguments and timeouts."""

    engine_name = "tesseract"

    def __init__(self, settings: ReaderSettings | None = None) -> None:
        self._settings = settings or get_reader_settings()

    def _resolve_executable(self) -> str | None:
        configured = self._settings.tesseract_cmd.strip()
        if configured:
            if Path(configured).is_file():
                return configured
            return shutil.which(configured)

        found = shutil.which("tesseract")
        if found:
            return found

        # Check standard Windows install locations as fallback discovery
        for candidate in (
            r"C:\Program Files\Tesseract-OCR\tesseract.exe",
            r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        ):
            if Path(candidate).is_file():
                return candidate
        return None

    def _build_env(self) -> dict[str, str] | None:
        prefix = self._settings.tessdata_prefix.strip()
        if not prefix:
            return None
        env = os.environ.copy()
        env["TESSDATA_PREFIX"] = prefix
        return env

    def is_available(self) -> bool:
        exe = self._resolve_executable()
        if not exe:
            return False
        try:
            res = subprocess.run(
                [exe, "--version"],
                capture_output=True,
                text=True,
                timeout=5,
                shell=False,
                env=self._build_env(),
            )
            return res.returncode == 0
        except (OSError, subprocess.SubprocessError):
            return False

    def available_languages(self) -> set[str]:
        exe = self._resolve_executable()
        if not exe:
            return set()
        try:
            res = subprocess.run(
                [exe, "--list-langs"],
                capture_output=True,
                text=True,
                timeout=10,
                shell=False,
                env=self._build_env(),
            )
            if res.returncode != 0:
                return set()
            lines = [line.strip() for line in res.stdout.splitlines() if line.strip()]
            # First line is usually "List of available languages in ..."
            return {
                line
                for line in lines
                if not line.lower().startswith("list of available languages")
            }
        except (OSError, subprocess.SubprocessError):
            return set()

    def preprocess_image(self, image: Image.Image) -> tuple[Image.Image, dict[str, object]]:
        """Normalize orientation, contrast, grayscale, and low-resolution scaling."""
        oriented = ImageOps.exif_transpose(image)
        if oriented.mode not in ("RGB", "L"):
            oriented = oriented.convert("RGB")
        gray = oriented.convert("L")
        gray = ImageOps.autocontrast(gray, cutoff=1)

        width, height = gray.size
        upscaled = False
        if width < 1000 and width > 0 and height > 0:
            scale = min(2.0, 1200.0 / width)
            new_w = int(width * scale)
            new_h = int(height * scale)
            if new_w * new_h <= self._settings.max_image_pixels:
                gray = gray.resize((new_w, new_h), Image.Resampling.LANCZOS)
                upscaled = True

        return gray, {"preprocessed_width": gray.size[0], "preprocessed_height": gray.size[1], "upscaled": upscaled}

    def extract_text(self, image: Image.Image, *, language: str = "eng") -> OCRResult:
        requested_lang = (language or self._settings.ocr_default_language).strip()
        if requested_lang not in self._settings.allowed_ocr_languages_set:
            raise OCRUnavailable(
                f"OCR language '{requested_lang}' is not enabled in server configuration."
            )

        exe = self._resolve_executable()
        if not exe:
            raise OCRUnavailable(
                "Tesseract OCR executable is not installed or not configured on this server. "
                "Install Tesseract OCR and ensure 'tesseract' is on PATH or set TESSERACT_CMD."
            )

        langs = self.available_languages()
        if requested_lang not in langs:
            raise OCRUnavailable(
                f"Tesseract language data for '{requested_lang}' is missing. "
                "Install the corresponding traineddata package."
            )

        pytesseract.pytesseract.tesseract_cmd = exe
        processed_img, pre_meta = self.preprocess_image(image)
        config_flags = "--oem 3 --psm 3"
        if self._settings.tessdata_prefix.strip():
            config_flags += f' --tessdata-dir "{self._settings.tessdata_prefix.strip()}"'

        try:
            data = pytesseract.image_to_data(
                processed_img,
                lang=requested_lang,
                config=config_flags,
                output_type=Output.DICT,
                timeout=self._settings.ocr_timeout_seconds,
            )
        except TesseractNotFoundError as exc:
            raise OCRUnavailable("Tesseract OCR executable could not be executed.") from exc
        except RuntimeError as exc:
            raise OCRProcessingFailed("OCR processing timed out.") from exc
        except (TesseractError, OSError) as exc:
            raise OCRProcessingFailed("OCR engine failed to process the image.") from exc

        text, confidence = self._reconstruct_text_and_confidence(data)
        warnings: list[str] = []
        if not text:
            warnings.append("OCR completed but detected no readable text.")

        return OCRResult(
            text=text,
            engine=self.engine_name,
            language=requested_lang,
            confidence=confidence,
            warnings=warnings,
            metadata=pre_meta,
        )

    @staticmethod
    def _reconstruct_text_and_confidence(data: dict) -> tuple[str, float | None]:
        words = data.get("text") or []
        confs = data.get("conf") or []
        blocks = data.get("block_num") or []
        pars = data.get("par_num") or []
        lines = data.get("line_num") or []

        grouped_lines: dict[tuple[int, int, int], list[str]] = {}
        valid_confidences: list[float] = []

        total = len(words)
        for i in range(total):
            word = str(words[i]).strip()
            if not word:
                continue
            key = (
                int(blocks[i]) if i < len(blocks) else 0,
                int(pars[i]) if i < len(pars) else 0,
                int(lines[i]) if i < len(lines) else 0,
            )
            grouped_lines.setdefault(key, []).append(word)

            if i < len(confs):
                try:
                    conf_val = float(confs[i])
                    if 0.0 <= conf_val <= 100.0:
                        valid_confidences.append(conf_val)
                except (TypeError, ValueError):
                    pass

        paragraphs: dict[tuple[int, int], list[str]] = {}
        for (blk, par, _line), line_words in grouped_lines.items():
            paragraphs.setdefault((blk, par), []).append(" ".join(line_words))

        text = "\n\n".join("\n".join(par_lines) for par_lines in paragraphs.values()).strip()
        avg_confidence = (
            round(sum(valid_confidences) / len(valid_confidences), 2)
            if valid_confidences
            else None
        )
        return text, avg_confidence


__all__ = ["OCRProvider", "TesseractOCRProvider"]
