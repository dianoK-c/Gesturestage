// Calls Claude Haiku when student hasn't written an explanation for a part.
// Only used as fallback — student explanations always take priority.

export async function getAIExplanation(projectName, partName) {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': window.__CLAUDE_API_KEY || '',
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 120,
        messages: [{
          role: 'user',
          content: `This is a hardware project called "${projectName}". ` +
            `The viewer is pointing at a part called "${partName}". ` +
            `Give a 2 sentence simple explanation of what this part typically does in such a project. ` +
            `Be concise and clear for a non-technical audience.`
        }]
      })
    });

    const data = await response.json();
    return data.content?.[0]?.text || 'This part plays an important role in the project.';
  } catch (err) {
    console.error('AI helper error:', err);
    return `The ${partName} is a key component of this hardware project.`;
  }
}