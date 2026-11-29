CREATE TABLE academic_directions (
  slug text PRIMARY KEY,
  title text NOT NULL,
  title_zh text NOT NULL,
  summary text NOT NULL,
  summary_zh text NOT NULL,
  career_field text NOT NULL
);

CREATE TABLE academic_direction_careers (
  direction_slug text NOT NULL REFERENCES academic_directions(slug) ON DELETE CASCADE,
  career_id integer NOT NULL REFERENCES career_roles(id) ON DELETE CASCADE,
  PRIMARY KEY (direction_slug, career_id)
);
CREATE INDEX academic_direction_careers_role_idx ON academic_direction_careers(career_id);

INSERT INTO academic_directions (slug, title, title_zh, summary, summary_zh, career_field) VALUES
  ('computer-science', 'Computer Science', '计算机科学', 'Study algorithms, computation, and computer systems.', '学习算法、计算理论与计算机系统。', 'Technology & AI'),
  ('software-engineering', 'Software Engineering', '软件工程', 'Design, test, and maintain software systems.', '设计、测试与维护软件系统。', 'Technology & AI'),
  ('mathematics', 'Mathematics', '数学', 'Study mathematical structures, proofs, and quantitative models.', '学习数学结构、证明与定量模型。', 'Education & Research'),
  ('physics', 'Physics', '物理学', 'Study matter, energy, and physical systems.', '学习物质、能量与物理系统。', 'Education & Research'),
  ('chemistry', 'Chemistry', '化学', 'Study substances, reactions, and laboratory methods.', '学习物质、反应与实验方法。', 'Education & Research'),
  ('biology', 'Biology', '生物学', 'Study living organisms, genetics, and ecosystems.', '学习生物体、遗传学和生态系统。', 'Medicine & Healthcare'),
  ('economics', 'Economics', '经济学', 'Study markets, incentives, and economic policy.', '学习市场、激励机制与经济政策。', 'Business & Finance'),
  ('history', 'History', '历史学', 'Interpret historical sources, events, and societies.', '解读历史资料、事件与社会。', 'Education & Research'),
  ('psychology', 'Psychology', '心理学', 'Study behavior, cognition, and research methods.', '学习行为、认知与研究方法。', 'Psychology & Mental Health'),
  ('mechanical-engineering', 'Mechanical Engineering', '机械工程', 'Study mechanics, materials, and machine design.', '学习力学、材料与机械设计。', 'Engineering & Architecture'),
  ('electrical-engineering', 'Electrical Engineering', '电气工程', 'Study circuits, power, and control systems.', '学习电路、电力与控制系统。', 'Engineering & Architecture'),
  ('environmental-science', 'Environmental Science', '环境科学', 'Study the environment, ecosystems, and human impacts.', '学习环境、生态系统与人类活动的影响。', 'Environment & Social Impact'),
  ('design', 'Design', '设计学', 'Study visual communication and the design of products and services.', '学习视觉传达，以及产品和服务设计。', 'Art & Design'),
  ('education', 'Education', '教育学', 'Study learning, teaching methods, and curriculum development.', '学习学习科学、教学方法与课程开发。', 'Education & Research'),
  ('communication', 'Communication', '传播学', 'Study communication, media, and public audiences.', '学习传播、媒介与公众受众。', 'Media & Communication'),
  ('law', 'Law', '法学', 'Study legal systems, reasoning, and legal institutions.', '学习法律体系、法律推理与法治机构。', 'Law & Legal');

INSERT INTO academic_direction_careers (direction_slug, career_id)
SELECT links.direction_slug, career.id
FROM (VALUES
  ('computer-science', 'software-engineer'),
  ('computer-science', 'data-scientist'),
  ('computer-science', 'machine-learning-engineer'),
  ('software-engineering', 'software-engineer'),
  ('software-engineering', 'full-stack-developer'),
  ('software-engineering', 'qa-automation-engineer'),
  ('mathematics', 'mathematician'),
  ('mathematics', 'statistician'),
  ('mathematics', 'actuary'),
  ('physics', 'physicist'),
  ('physics', 'mechanical-engineer'),
  ('physics', 'electrical-engineer'),
  ('chemistry', 'chemist'),
  ('chemistry', 'chemical-engineer'),
  ('chemistry', 'materials-scientist'),
  ('biology', 'wildlife-biologist'),
  ('biology', 'microbiologist'),
  ('biology', 'biotechnologist'),
  ('economics', 'economist'),
  ('economics', 'financial-analyst'),
  ('economics', 'policy-analyst'),
  ('history', 'historian'),
  ('history', 'archivist'),
  ('history', 'museum-curator'),
  ('psychology', 'clinical-psychologist'),
  ('psychology', 'school-psychologist'),
  ('psychology', 'industrial-organizational-psychologist'),
  ('mechanical-engineering', 'mechanical-engineer'),
  ('mechanical-engineering', 'robotics-engineer'),
  ('mechanical-engineering', 'manufacturing-engineer'),
  ('electrical-engineering', 'electrical-engineer'),
  ('electrical-engineering', 'power-systems-engineer'),
  ('electrical-engineering', 'electronics-engineer'),
  ('environmental-science', 'environmental-scientist'),
  ('environmental-science', 'conservation-scientist'),
  ('environmental-science', 'wildlife-biologist'),
  ('design', 'graphic-designer'),
  ('design', 'ux-designer'),
  ('design', 'industrial-designer'),
  ('education', 'teacher'),
  ('education', 'instructional-designer'),
  ('education', 'curriculum-developer'),
  ('communication', 'journalist'),
  ('communication', 'public-relations-specialist'),
  ('communication', 'communications-specialist'),
  ('law', 'lawyer'),
  ('law', 'paralegal'),
  ('law', 'compliance-officer')
) AS links(direction_slug, career_slug)
JOIN career_roles career ON career.slug = links.career_slug;
