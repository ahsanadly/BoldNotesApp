export const formatMarkdownHeadings = (text: string) => {
  return (
    text
      // 1. Convert lines like "TOPICS DISCUSSED:" into markdown heading
      .replace(/^([A-Z][A-Z\s]+):\s*$/gm, (_, header) => `### ${header.trim()}`)
      // 2. Convert section titles (top-level bullets) into h4 headings
      .replace(
        /^-\s+([A-Z][A-Za-z0-9\s\/&-]+)$/gm,
        (_, section) => `#### ${section.trim()}`,
      )
      // 3. Leave all other bullets as is (details)
      // 4. Remove extra indentation (spaces or tabs) from bullet points and paragraphs
      .split('\n')
      .map(line => line.replace(/^\s{4}/, '').replace(/^\t/, ''))
      .join('\n')
      .replace(/\n{2,}/g, '\n\n')
  );
};
