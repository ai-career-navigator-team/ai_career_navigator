export const resources = [
  {
    id: 'sql-course', title: 'SQL Fundamentals', type: 'Course', level: 'Beginner', minutes: 25,
    description: 'Query a table and summarize its records.',
    steps: [
      'Create a table called study_sessions with topic and minutes columns. Insert three sessions, with two sessions on the same topic.',
      'Use SELECT to list sessions longer than 20 minutes. Then use GROUP BY topic and SUM(minutes) to calculate time per topic.',
      'Check that the total of your grouped results matches the total of the original rows.',
    ],
  },
  {
    id: 'sql-lab', title: 'Practice SQL Joins', type: 'Lab', level: 'Intermediate', minutes: 30,
    description: 'Compare inner and left joins using a small dataset.',
    steps: [
      'Create students and submissions tables linked by student ID. Include one student with no submissions.',
      'Run an INNER JOIN, then a LEFT JOIN from students to submissions. Compare the row counts and identify where NULL appears.',
      'Add a second submission for one student. Explain how the one-to-many relationship changes the result.',
    ],
  },
  {
    id: 'ai-workshop', title: 'Evaluate an AI Feature', type: 'Workshop', level: 'Intermediate', minutes: 45,
    description: 'Write a rubric and use it to compare two sample responses.',
    steps: [
      'Choose a product task, such as summarizing meeting notes. Define what a successful response must preserve.',
      'Write a three-point rubric for accuracy, coverage, and clarity, with a concrete example for each score.',
      'Score two example responses and explain one change that would improve the lower-scoring response.',
    ],
  },
  {
    id: 'interview-guide', title: 'User Interview Field Guide', type: 'Reading guide', level: 'Beginner', minutes: 15,
    description: 'Prepare questions that elicit concrete examples.',
    steps: [
      'Start with a specific past experience. Ask “Tell me about the last time you…” and give the participant time to answer.',
      'Follow up on what happened, what they tried, and what they expected. Record observations separately from interpretations.',
      'Summarize one recurring problem and one question that needs more evidence.',
    ],
  },
  {
    id: 'study-dashboard', title: 'Build a Study Dashboard', type: 'Project', level: 'Beginner', minutes: 90,
    description: 'Create a dashboard from a small study-session dataset.',
    steps: [
      'Create a fictional CSV with date, topic, and minutes. Group the data by week and topic and show the total time.',
      'Draw a chart or build a simple web dashboard. Add a topic filter and an empty state.',
      'Deliver the CSV, a screenshot, and a short README explaining your data and design decisions.',
    ],
  },
  {
    id: 'evaluation-plan', title: 'Design an AI Evaluation Plan', type: 'Project', level: 'Intermediate', minutes: 90,
    description: 'Propose how to evaluate a product feature before launch.',
    steps: [
      'Describe the feature, intended users, and two situations that would matter if the feature failed.',
      'Create a 10-example evaluation set with expected outcomes and a rubric.',
      'Deliver a one-page plan with metrics, release criteria, and a short discussion of what the evaluation does not cover.',
    ],
  },
]

export const learningPaths = [
  { title: 'SQL for Data Analysis', steps: ['sql-course', 'sql-lab', 'study-dashboard'] },
  { title: 'AI Product Management', steps: ['interview-guide', 'ai-workshop', 'evaluation-plan'] },
]
