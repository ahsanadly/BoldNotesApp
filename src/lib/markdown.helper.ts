export const formatMarkdownHeadings = (text: string) => {
  return (
    text
      // Convert lines like "MEETING PURPOSE:" into proper markdown headings
      .replace(/^([A-Z ]+):$/gm, (_, header) => `### ${header.trim()}`)
      // Convert subtopics into heading 4
      .replace(
        /^- ([A-Z][^\n:]+):/gm,
        (_, subtopic) => `#### ${subtopic.trim()}`,
      )
      // Remove extra indentation (spaces or tabs) from bullet points and paragraphs
      .split('\n')
      .map(line => line.replace(/^\s{4}/, '').replace(/^\t/, '')) // remove 4 leading spaces or a tab
      .join('\n')
      .replace(/\n{2,}/g, '\n\n')
  );
};
