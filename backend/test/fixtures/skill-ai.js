export function skillAiFixture() {
  return {
    id: 'gemini',
    model: 'skills-workspace-fixture',
    async generate({ contents, systemInstruction }) {
      const input = JSON.parse(contents);
      const zh = systemInstruction.includes('Simplified Chinese');
      if (input.count) return JSON.stringify({ questions: Array.from({ length: input.count }, (_, index) => ({
        kind: index === 0 || input.type === 'practical' ? 'practical' : 'question',
        prompt: zh ? `步骤${index + 1}：为虚构项目编写说明。` : `Step ${index + 1}: Describe your approach for a fictional project.`,
        criterion: zh ? '指出可验证的预期结果。' : 'Identify a verifiable outcome.',
      })) });
      if (input.answers) return JSON.stringify({ ratings: input.answers.map(answer => ({
        score: 3, feedback: zh ? '添加一个衡量结果的例子。' : 'Add an example that measures the outcome.', evidence: answer.slice(0, 15),
      })) });
      return JSON.stringify({ steps: [1, 2, 3].map(step => ({
        objective: zh ? `练习目标 ${step}` : `Practice objective ${step}`,
        exercise: zh ? '为虚构项目写一个示例。' : 'Write an example for a fictional project.',
        completion: zh ? '说明如何检查结果。' : 'Explain how to check the outcome.',
      })) });
    },
  };
}
