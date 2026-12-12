import type { NoteTemplateType } from "@bloom-notes/api/notesTypes";

export interface NoteTemplateDefinition {
  id: NoteTemplateType;
  label: string;
  description: string;
  initialHtml: string;
}

export const NOTE_TEMPLATES: NoteTemplateDefinition[] = [
  {
    id: "general",
    label: "General Notes",
    description: "Clean headings and key points for flexible studying.",
    initialHtml: "<h2>Main Topic</h2><p>Start writing your ideas here...</p><ul><li>Key point</li></ul>",
  },
  {
    id: "cornell",
    label: "Cornell Notes",
    description: "Cue questions, detailed notes, and summary.",
    initialHtml:
      "<h2>Cue Questions &amp; Keywords</h2><ul><li>Key question or term</li></ul><h2>Detailed Notes</h2><p>Clear explanations and examples...</p><h2>Summary</h2><p>Two-sentence takeaway in plain words.</p>",
  },
  {
    id: "chapter",
    label: "Chapter Notes",
    description: "Organize textbook chapters into sections and takeaways.",
    initialHtml:
      "<h2>Chapter Overview</h2><p></p><h2>Core Sections</h2><ul><li>Section 1</li><li>Section 2</li></ul><h2>Important Definitions</h2><p></p>",
  },
  {
    id: "lecture",
    label: "Lecture Notes",
    description: "Capture class goals, live points, and follow-up questions.",
    initialHtml:
      "<h2>Lecture Focus</h2><p></p><h2>Key Points</h2><ul><li>Main idea</li></ul><h2>Questions to Revisit</h2><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><p>Follow up on topic</p></li></ul>",
  },
  {
    id: "concept",
    label: "Concept Notes",
    description: "Break down a core idea, why it matters, and examples.",
    initialHtml:
      "<h2>Concept Name</h2><p></p><h2>How It Works</h2><p></p><h2>Real-World Example</h2><p></p>",
  },
  {
    id: "revision",
    label: "Revision Notes",
    description: "High-yield revision checklist for exams.",
    initialHtml:
      "<h2>Must-Know Facts</h2><ul><li>Fact 1</li></ul><h2>Common Pitfalls</h2><p></p><h2>Revision Checklist</h2><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><p>Review key terms</p></li></ul>",
  },
  {
    id: "qa",
    label: "Question & Answer Notes",
    description: "Active recall study prompts paired with plain answers.",
    initialHtml:
      "<h3>Question 1: What is the main idea?</h3><p>Answer: ...</p><h3>Question 2: Why does this happen?</h3><p>Answer: ...</p>",
  },
  {
    id: "vocabulary",
    label: "Vocabulary Notes",
    description: "Track unfamiliar terms, simple meanings, and examples.",
    initialHtml:
      "<h2>Key Terms</h2><ul><li><strong>Term</strong> — Simple meaning and context example.</li></ul>",
  },
  {
    id: "summary",
    label: "Summary Notes",
    description: "Short synthesis of the essential takeaways.",
    initialHtml:
      "<h2>Core Takeaways</h2><ul><li>Takeaway 1</li><li>Takeaway 2</li></ul><h2>In One Sentence</h2><blockquote></blockquote>",
  },
  {
    id: "step_by_step",
    label: "Step-by-Step Notes",
    description: "Ordered sequence for processes, formulas, or methods.",
    initialHtml:
      "<h2>Process Overview</h2><p></p><h2>Steps</h2><ol><li>Step 1</li><li>Step 2</li><li>Step 3</li></ol>",
  },
];
