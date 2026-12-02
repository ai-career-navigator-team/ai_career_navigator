const phaseDefinitions = [
  {
    title: 'Foundations',
    description:
      'Build a strong foundation in Python, mathematics and statistics.',
    status: 'completed',
    milestones: [
      'Python Programming',
      'Mathematics for AI',
      'Probability and Statistics'
    ]
  },
  {
    title: 'Core Machine Learning',
    description:
      'Master machine learning algorithms and model development.',
    status: 'in-progress',
    milestones: [
      'Supervised Learning',
      'Unsupervised Learning',
      'Model Evaluation'
    ]
  },
  {
    title: 'Deep Learning',
    description:
      'Explore neural networks and advanced AI techniques.',
    status: 'not-started',
    milestones: [
      'Neural Networks',
      'Computer Vision',
      'Natural Language Processing'
    ]
  },
  {
    title: 'Professional Development',
    description:
      'Build your portfolio and prepare for your AI career.',
    status: 'not-started',
    milestones: [
      'Portfolio Development',
      'Practical AI Projects',
      'Interview Preparation'
    ]
  }
]

export const demoRoadmap = {
  schemaVersion: 1,
  id: 'demo-ai-engineer',
  type: 'career-path',
  title: 'Your AI Engineer Roadmap',
  description:
    'A structured learning journey from foundational knowledge to professional AI engineering skills.',
  duration: '6 months',

  phases: phaseDefinitions.map((phase, phaseIndex) => ({
    id: `demo-phase-${phaseIndex}`,
    title: phase.title,
    description: phase.description,

    milestones: phase.milestones.map((title, milestoneIndex) => ({
      id: `demo-milestone-${phaseIndex}-${milestoneIndex}`,
      title,

      tasks: [
        'Learn the fundamentals',
        'Study practical examples',
        'Complete a practical exercise',
        'Review your knowledge'
      ].map((taskTitle, taskIndex) => ({
        id: `demo-task-${phaseIndex}-${milestoneIndex}-${taskIndex}`,
        title: `${taskTitle}: ${title}`,
        description: `Develop and practice skills related to ${title}.`,
        estimatedHours: 4,

        status: phaseIndex === 1
          ? taskIndex === 0
            ? 'completed'
            : taskIndex === 1
              ? 'in-progress'
              : 'not-started'
          : phase.status,

        resources: taskIndex < 2
          ? [{
              title: 'Python Documentation',
              url: 'https://docs.python.org/3/'
            }]
          : []
      }))
    }))
  }))
}
