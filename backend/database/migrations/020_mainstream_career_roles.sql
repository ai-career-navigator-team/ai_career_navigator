-- Add mainstream roles without replacing existing slugs, identities or saved snapshots.
-- Broad roles cover a distinct general remit. Specialization names remain metadata.
LOCK TABLE career_roles IN SHARE ROW EXCLUSIVE MODE;

WITH field_labels (career_field, title_zh, cluster) AS (
    VALUES
    ('Technology & AI', '技术与人工智能', 'Tech & Data'),
    ('Art & Design', '艺术与设计', 'Design & Creative'),
    ('Law & Legal', '法律与法务', 'Communication & Law/Operations'),
    ('Medicine & Healthcare', '医疗与健康', 'Science & Health/Environment'),
    ('Psychology & Mental Health', '心理与精神健康', 'People & Psychology/Education'),
    ('Business & Finance', '商业与金融', 'Business & Product'),
    ('Education & Research', '教育与研究', 'People & Psychology/Education'),
    ('Engineering & Architecture', '工程与建筑', 'Science & Health/Environment'),
    ('Media & Communication', '媒体与传播', 'Communication & Law/Operations'),
    ('Environment & Social Impact', '环境与社会影响', 'Science & Health/Environment')
),
new_roles (
    slug, title, title_zh, career_field, summary, summary_zh, specialization, specialization_zh,
    skills, skills_zh, education, education_zh, traits
) AS (
    VALUES
    ('software-engineer', 'Software Engineer', '软件工程师', 'Technology & AI',
     'Designs, builds and maintains software, using tests and code review to manage changes across a product.', '设计、开发和维护软件，通过测试和代码审查管理产品变更。',
     ARRAY['Application development', 'Software quality and maintenance'], ARRAY['应用软件开发', '软件质量与维护'],
     ARRAY['Programming', 'Software design', 'Version control', 'Automated testing'], ARRAY['编程', '软件设计', '版本控制', '自动化测试'],
     'Computer science or related study, vocational training, or demonstrated experience building and maintaining software.', '计算机科学或相关学习、职业培训，或可证明的软件开发与维护经验。', ARRAY['coding', 'systems', 'troubleshooting']),
    ('systems-administrator', 'Systems Administrator', '系统管理员', 'Technology & AI',
     'Maintains shared computing systems, manages accounts and restores service when routine operations fail.', '维护共享计算系统，管理账户，并在日常运营故障时恢复服务。',
     ARRAY['IT infrastructure operations'], ARRAY['信息技术基础设施运维'],
     ARRAY['Operating systems', 'System monitoring', 'Backup recovery'], ARRAY['操作系统', '系统监控', '备份恢复'],
     'IT training or equivalent experience in infrastructure support or system operations.', '信息技术培训，或基础设施支持和系统运维方面的同等经验。', ARRAY['systems', 'operations', 'troubleshooting']),
    ('cybersecurity-analyst', 'Cybersecurity Analyst', '网络安全分析师', 'Technology & AI',
     'Assesses security risks, reviews controls and coordinates mitigation across business systems.', '评估安全风险、检查防护控制，并协调业务系统的风险缓解工作。',
     ARRAY['Security risk and control assurance'], ARRAY['安全风险与控制保障'],
     ARRAY['Security risk assessment', 'Control review', 'Incident documentation'], ARRAY['安全风险评估', '控制审查', '事件记录'],
     'Information security, IT or equivalent experience, with additional training for the employer’s environment.', '信息安全、信息技术相关教育或同等经验，并接受与雇主环境相关的培训。', ARRAY['analytics', 'systems', 'quality']),
    ('visual-merchandiser', 'Visual Merchandiser', '视觉陈列师', 'Art & Design',
     'Plans store displays that help shoppers find items and understand product groupings.', '规划店面陈列，帮助顾客寻找商品并理解商品组合。',
     ARRAY['Retail display design'], ARRAY['零售陈列设计'],
     ARRAY['Visual composition', 'Space planning', 'Retail observation'], ARRAY['视觉构成', '空间规划', '零售观察'],
     'Retail, design or merchandising training and examples of display work.', '零售、设计或商品陈列培训，以及陈列作品实例。', ARRAY['creative', 'visual', 'design']),
    ('sign-maker', 'Sign Maker', '标识制作师', 'Art & Design',
     'Turns approved designs into physical signs and checks that materials and lettering suit their installation site.', '将批准的设计制作成实体标识，并检查材料和文字是否适合安装场地。',
     ARRAY['Sign fabrication'], ARRAY['标识加工制作'],
     ARRAY['Layout interpretation', 'Material selection', 'Production quality checks'], ARRAY['版面识读', '材料选型', '制作质量检查'],
     'Sign production training or supervised workshop experience; installation requirements vary locally.', '标识制作培训或受指导的车间经验；安装要求因地区而异。', ARRAY['creative', 'hands-on', 'quality']),
    ('judge', 'Judge', '法官', 'Law & Legal',
     'Presides over proceedings, weighs legal arguments and evidence, and issues reasoned decisions.', '主持诉讼程序，审视法律论证与证据，并作出有理由的裁判。',
     ARRAY['Judicial decision-making'], ARRAY['司法裁判'],
     ARRAY['Legal reasoning', 'Evidence evaluation', 'Decision writing'], ARRAY['法律推理', '证据审查', '裁判文书写作'],
     'Legal qualifications and judicial selection, appointment or examination requirements depend on the jurisdiction.', '法律资质及法官遴选、任命或考试要求由司法辖区规定。', ARRAY['law', 'analytics', 'public-service']),
    ('court-administrator', 'Court Administrator', '法院行政主管', 'Law & Legal',
     'Manages court operations including staffing, case scheduling and service standards.', '管理法院运营，包括人员配置、案件排期与服务标准。',
     ARRAY['Court operations management'], ARRAY['法院运营管理'],
     ARRAY['Workload planning', 'Court procedure', 'Service management'], ARRAY['工作量规划', '法院程序', '服务管理'],
     'Public administration, legal administration or supervisory court experience; requirements depend on the court system.', '公共管理、法律行政或法院管理经验；具体要求由法院体系规定。', ARRAY['organization', 'planning', 'public-service']),
    ('nursing-assistant', 'Nursing Assistant', '护理助理', 'Medicine & Healthcare',
     'Helps patients with daily care and reports observations to licensed nursing staff.', '协助患者完成日常照护，并向持证护理人员报告观察情况。',
     ARRAY['Direct patient support'], ARRAY['一线患者照护辅助'],
     ARRAY['Patient observation', 'Safe mobility assistance', 'Care documentation'], ARRAY['患者观察', '安全移动协助', '照护记录'],
     'Supervised nursing assistant training and any locally required certification or registration.', '受指导的护理助理培训及当地所需认证或注册。', ARRAY['people', 'helping', 'quality']),
    ('medical-assistant', 'Medical Assistant', '诊所医疗助理', 'Medicine & Healthcare',
     'Coordinates patient intake and supports routine clinic work within the scope delegated by clinicians.', '协调患者接诊登记，并在临床人员授权范围内协助完成诊所日常工作。',
     ARRAY['Outpatient clinic support'], ARRAY['门诊诊疗辅助'],
     ARRAY['Patient intake', 'Clinical records', 'Appointment coordination'], ARRAY['接诊登记', '临床记录', '预约协调'],
     'Medical assisting or clinic support training; permitted duties and credentials vary by location.', '医疗助理或诊所辅助培训；允许承担的职责和资质因地区而异。', ARRAY['people', 'operations', 'organization']),
    ('veterinary-technician', 'Veterinary Technician', '兽医技术员', 'Medicine & Healthcare',
     'Supports animal care and diagnostic workflows under veterinary supervision and records observations.', '在兽医监督下协助动物护理与诊断流程，并记录观察结果。',
     ARRAY['Veterinary clinical support'], ARRAY['兽医临床辅助'],
     ARRAY['Animal handling', 'Clinical documentation', 'Patient monitoring'], ARRAY['动物保定', '临床记录', '动物状态监测'],
     'Recognized veterinary technology training and locally required credentials where applicable.', '认可的兽医技术培训，以及当地适用的执业资质。', ARRAY['science', 'helping', 'quality']),
    ('dispensing-optician', 'Dispensing Optician', '眼镜验配师', 'Medicine & Healthcare',
     'Helps customers select and fit eyewear using prescriptions and fitting measurements.', '依据处方和验配测量结果，帮助顾客选择和调整眼镜。',
     ARRAY['Eyewear fitting'], ARRAY['眼镜验配'],
     ARRAY['Optical measurements', 'Frame fitting', 'Customer communication'], ARRAY['光学测量', '镜架调校', '客户沟通'],
     'Optical dispensing training or apprenticeship; registration or licensing may be required locally.', '眼镜验配培训或学徒经历；当地可能要求注册或执照。', ARRAY['people', 'hands-on', 'quality']),
    ('psychiatrist', 'Psychiatrist', '精神科医师', 'Psychology & Mental Health',
     'Evaluates mental health conditions and coordinates medical treatment and follow-up within a care team.', '评估精神健康状况，在照护团队内协调医疗治疗与随访。',
     ARRAY['Psychiatric medicine'], ARRAY['精神科医学'],
     ARRAY['Clinical assessment', 'Treatment planning', 'Care coordination'], ARRAY['临床评估', '治疗规划', '照护协调'],
     'Medical degree, supervised psychiatry specialty training, and the applicable medical license and specialist credentials.', '医学学历、受监督的精神科专科培训，以及适用的医师执照和专科资质。', ARRAY['science', 'people', 'helping']),
    ('community-social-worker', 'Community Social Worker', '社区社会工作者', 'Psychology & Mental Health',
     'Helps residents navigate community services and coordinates support with local agencies.', '帮助居民了解并使用社区服务，并与当地机构协调支持。',
     ARRAY['Community service navigation'], ARRAY['社区服务转介'],
     ARRAY['Needs assessment', 'Service referral', 'Case documentation'], ARRAY['需求评估', '服务转介', '个案记录'],
     'Social work education or relevant community service experience; protected titles and practice requirements vary by jurisdiction.', '社会工作教育或相关社区服务经验；受保护的职称与执业要求因地区而异。', ARRAY['people', 'helping', 'public-service']),
    ('product-manager', 'Product Manager', '产品经理', 'Business & Finance',
     'Defines customer problems, sets product priorities and evaluates whether changes achieve intended outcomes.', '界定客户问题、确定产品优先级，并评估变更是否达到预期效果。',
     ARRAY['Product discovery', 'Product strategy'], ARRAY['产品探索', '产品战略'],
     ARRAY['Customer research', 'Product prioritization', 'Outcome measurement'], ARRAY['客户研究', '产品优先级管理', '成效衡量'],
     'Experience in product delivery, research, operations or a related area; business or design study can help.', '产品交付、研究、运营或相关领域经验；商业或设计学习有帮助。', ARRAY['product', 'planning', 'analytics']),
    ('sales-representative', 'Sales Representative', '销售代表', 'Business & Finance',
     'Identifies prospective customers, explains product fit and follows up on orders or proposals.', '识别潜在客户、说明产品适用场景，并跟进订单或方案。',
     ARRAY['Business-to-business sales', 'Retail sales'], ARRAY['企业客户销售', '零售销售'],
     ARRAY['Needs discovery', 'Product presentation', 'Customer relationship management'], ARRAY['需求访谈', '产品介绍', '客户关系管理'],
     'Sales training or customer-facing experience; sector-specific credentials can apply.', '销售培训或面向客户的经验；部分行业可能要求专项资质。', ARRAY['people', 'communication', 'business']),
    ('customer-service-representative', 'Customer Service Representative', '客户服务代表', 'Business & Finance',
     'Answers customer questions, resolves routine issues and escalates cases that need specialist support.', '解答客户问题、解决常见问题，并将需专业支持的个案升级处理。',
     ARRAY['Customer support operations'], ARRAY['客户支持运营'],
     ARRAY['Active listening', 'Issue triage', 'Case recording'], ARRAY['积极倾听', '问题分流', '个案记录'],
     'Customer service training or experience; employers typically provide product and process training.', '客户服务培训或经验；雇主通常提供产品和流程培训。', ARRAY['people', 'helping', 'communication']),
    ('restaurant-chef', 'Chef', '厨师', 'Business & Finance',
     'Plans kitchen production, prepares dishes and coordinates timing and quality during service.', '规划厨房生产、制作菜品，并协调供餐时的出品节奏与质量。',
     ARRAY['Professional kitchen production'], ARRAY['专业厨房生产'],
     ARRAY['Menu planning', 'Food preparation', 'Kitchen coordination'], ARRAY['菜单设计', '食材处理与烹调', '厨房协调'],
     'Culinary training, apprenticeship or professional kitchen experience, plus locally required food safety training.', '烹饪培训、学徒经历或专业厨房经验，并完成当地要求的食品安全培训。', ARRAY['hands-on', 'creative', 'operations']),
    ('bank-teller', 'Bank Teller', '银行柜员', 'Business & Finance',
     'Processes routine branch transactions, verifies information and refers customers to appropriate banking services.', '办理网点常规交易、核验信息，并向客户推荐合适的银行服务渠道。',
     ARRAY['Branch banking operations'], ARRAY['银行网点运营'],
     ARRAY['Transaction reconciliation', 'Customer service', 'Record accuracy'], ARRAY['交易对账', '客户服务', '记录准确性'],
     'Employer-provided banking operations and compliance training; entry requirements vary by institution.', '接受雇主提供的银行运营和合规培训；入职要求因机构而异。', ARRAY['finance', 'quality', 'people']),
    ('librarian', 'Librarian', '图书馆员', 'Education & Research',
     'Organizes information collections, helps users find sources and develops access programs.', '组织信息馆藏，帮助用户查找资料，并开展资源获取服务。',
     ARRAY['Public libraries', 'Academic libraries'], ARRAY['公共图书馆', '高校图书馆'],
     ARRAY['Information retrieval', 'Cataloging', 'Reference services'], ARRAY['信息检索', '文献编目', '参考咨询'],
     'Library and information science training; professional posts may require a recognized degree.', '图书馆与信息科学培训；专业岗位可能要求认可学历。', ARRAY['research', 'helping', 'organization']),
    ('physicist', 'Physicist', '物理学家', 'Education & Research',
     'Uses models and measurements to explain physical phenomena and assess uncertainty in results.', '利用模型和测量解释物理现象，并评估结果中的不确定性。',
     ARRAY['Experimental physics', 'Computational physics'], ARRAY['实验物理', '计算物理'],
     ARRAY['Mathematical modeling', 'Experimental design', 'Uncertainty analysis'], ARRAY['数学建模', '实验设计', '不确定性分析'],
     'Physics or related study; independent research positions typically require postgraduate training.', '物理学或相关学习；独立研究岗位通常要求研究生教育。', ARRAY['science', 'analytics', 'research']),
    ('mathematician', 'Mathematician', '数学家', 'Education & Research',
     'Develops mathematical models and checks the assumptions behind proofs or quantitative solutions.', '建立数学模型，并检验证明或定量解法背后的假设。',
     ARRAY['Applied mathematics', 'Mathematical research'], ARRAY['应用数学', '数学研究'],
     ARRAY['Mathematical reasoning', 'Model validation', 'Technical writing'], ARRAY['数学推理', '模型验证', '技术写作'],
     'Mathematics education; research and some specialist roles typically require postgraduate study.', '数学专业教育；研究及部分专业岗位通常要求研究生学习。', ARRAY['analytics', 'research', 'structure']),
    ('truck-driver', 'Truck Driver', '货车驾驶员', 'Engineering & Architecture',
     'Transports goods, plans trips around timing constraints and records vehicle and delivery checks.', '运送货物，根据时限规划行程，并记录车辆及交付检查情况。',
     ARRAY['Road freight operations'], ARRAY['公路货运'],
     ARRAY['Route planning', 'Vehicle checks', 'Delivery documentation'], ARRAY['路线规划', '车辆检查', '交付记录'],
     'Applicable commercial driving license and employer or regulator-required safety training.', '适用的商业驾驶执照及雇主或监管机构要求的安全培训。', ARRAY['operations', 'planning', 'quality']),
    ('airline-pilot', 'Airline Pilot', '民航飞行员', 'Engineering & Architecture',
     'Operates commercial flights with a crew and coordinates flight decisions with dispatch and air traffic control.', '与机组共同执飞商业航班，并与签派和空管协调飞行决策。',
     ARRAY['Commercial flight operations'], ARRAY['商业飞行运行'],
     ARRAY['Crew coordination', 'Flight planning', 'Situational awareness'], ARRAY['机组协作', '飞行计划', '态势感知'],
     'Applicable commercial or airline transport qualifications, medical certification, and operator type training.', '适用的商用或航线运输驾驶资质、体检合格证明及运营商机型培训。', ARRAY['systems', 'coordination', 'quality']),
    ('air-traffic-controller', 'Air Traffic Controller', '空中交通管制员', 'Engineering & Architecture',
     'Coordinates aircraft movements and communicates clearances within an assigned airspace or airport area.', '在指定空域或机场区域协调航空器运行并传达管制许可。',
     ARRAY['Air traffic services'], ARRAY['空中交通服务'],
     ARRAY['Traffic coordination', 'Standard phraseology', 'Situational awareness'], ARRAY['交通协调', '标准通话用语', '态势感知'],
     'Recognized controller training, supervised qualification and applicable medical and licensing requirements.', '认可的管制员培训、受监督的资格考核及适用的体检和执照要求。', ARRAY['planning', 'coordination', 'quality']),
    ('construction-laborer', 'Construction Laborer', '建筑施工工人', 'Engineering & Architecture',
     'Prepares work areas, moves materials and supports site trades under supervision.', '在监督下准备作业区域、搬运材料，并协助现场各工种完成任务。',
     ARRAY['Construction site operations'], ARRAY['施工现场作业'],
     ARRAY['Site coordination', 'Materials handling', 'Safety communication'], ARRAY['现场协调', '材料搬运', '安全沟通'],
     'On-the-job or vocational training and mandatory site safety instruction where required.', '岗位或职业培训，并在适用情况下完成强制性施工安全培训。', ARRAY['hands-on', 'operations', 'coordination']),
    ('translator', 'Translator', '译者', 'Media & Communication',
     'Produces written translations and verifies that terminology, tone and meaning match the source and audience.', '进行书面翻译，核对术语、语气和含义是否符合源文和目标受众。',
     ARRAY['Written translation', 'Technical translation'], ARRAY['笔译', '技术翻译'],
     ARRAY['Writing in the target language', 'Terminology research', 'Translation revision'], ARRAY['目标语言写作', '术语研究', '翻译审校'],
     'Strong working languages and a translation portfolio or qualification; certified work may have local rules.', '扎实的工作语言能力和翻译作品集或资质；认证翻译可能受当地规定约束。', ARRAY['communication', 'language', 'quality']),
    ('news-editor', 'News Editor', '新闻编辑', 'Media & Communication',
     'Edits reporting for accuracy and clarity and makes publication decisions with newsroom teams.', '编辑新闻稿件以确保准确清晰，并与编辑团队共同作出发布决定。',
     ARRAY['News editing'], ARRAY['新闻编辑'],
     ARRAY['Copy editing', 'Editorial judgment', 'Source verification'], ARRAY['稿件编辑', '编辑判断', '来源核实'],
     'Journalism experience and work samples that demonstrate editing and editorial judgment.', '新闻工作经验，以及体现编辑能力和判断力的作品。', ARRAY['communication', 'quality', 'storytelling']),
    ('actor', 'Actor', '演员', 'Media & Communication',
     'Interprets characters and collaborates with directors and cast in rehearsal and performance.', '诠释角色，在排练和演出中与导演及演员同伴协作。',
     ARRAY['Stage performance', 'Screen acting'], ARRAY['舞台表演', '影视表演'],
     ARRAY['Script interpretation', 'Voice and movement', 'Rehearsal collaboration'], ARRAY['剧本解读', '声音与形体', '排练协作'],
     'Performance training or demonstrable experience through auditions, productions or a showreel.', '表演培训，或通过试镜、演出和作品展示证明的实践经验。', ARRAY['creative', 'people', 'storytelling']),
    ('animal-care-worker', 'Animal Care Worker', '动物护理员', 'Environment & Social Impact',
     'Performs routine animal care in shelters or other facilities and reports changes in behavior or condition.', '在收容机构等场所承担日常动物护理，并报告行为或状态变化。',
     ARRAY['Animal shelter care'], ARRAY['动物收容所照护'],
     ARRAY['Animal observation', 'Care records', 'Facility hygiene'], ARRAY['动物观察', '护理记录', '场所卫生'],
     'Supervised animal care experience or vocational training; veterinary tasks require separate authorization.', '受指导的动物护理经验或职业培训；兽医相关工作另需授权。', ARRAY['helping', 'hands-on', 'quality']),
    ('environmental-health-inspector', 'Environmental Health Inspector', '环境卫生检查员', 'Environment & Social Impact',
     'Inspects public-facing facilities against applicable health standards and documents corrective actions.', '依据适用卫生标准检查公共服务场所，并记录整改措施。',
     ARRAY['Public health inspection'], ARRAY['公共卫生检查'],
     ARRAY['Standards interpretation', 'Inspection reporting', 'Risk communication'], ARRAY['标准解读', '检查报告', '风险沟通'],
     'Environmental health education or inspector training, plus local registration or authorization where required.', '环境卫生教育或检查员培训，以及当地所需注册或授权。', ARRAY['public-service', 'quality', 'analytics']),
    ('community-health-worker', 'Community Health Worker', '社区健康工作者', 'Environment & Social Impact',
     'Connects residents with health services and helps them navigate practical barriers to care.', '为居民对接健康服务，并帮助他们处理获得照护过程中的实际障碍。',
     ARRAY['Community outreach'], ARRAY['社区健康外展'],
     ARRAY['Health communication', 'Service navigation', 'Outreach coordination'], ARRAY['健康沟通', '服务转介指导', '外展协调'],
     'Community health training or supervised outreach experience; certification varies by location.', '社区健康培训或受指导的外展经验；认证要求因地区而异。', ARRAY['people', 'helping', 'public-service'])
),
catalog AS (
    SELECT roles.*, labels.cluster, labels.title_zh AS field_zh,
           ARRAY(SELECT DISTINCT btrim(regexp_replace(lower(term), '[^a-z0-9]+', '-', 'g'), '-')
                 FROM unnest(specialization || skills) AS terms(term)
                 ORDER BY 1) AS interests
    FROM new_roles AS roles
    JOIN field_labels AS labels USING (career_field)
)
INSERT INTO career_roles (slug, title, cluster, summary, tags, market_pulse)
SELECT slug, title, cluster, summary,
       ARRAY(SELECT DISTINCT CASE tag
           WHEN 'creative' THEN 'creativity'
           WHEN 'visual' THEN 'visual-design'
           WHEN 'design' THEN 'spatial-design'
           WHEN 'systems' THEN 'structure'
           WHEN 'coordination' THEN 'organization'
           WHEN 'helping' THEN 'empathy'
           WHEN 'finance' THEN 'analytics'
           WHEN 'product' THEN 'strategy'
           WHEN 'business' THEN 'presenting'
           WHEN 'language' THEN 'writing'
           ELSE tag
       END FROM unnest(traits) AS tags(tag) ORDER BY 1),
       jsonb_build_object(
           'career_field', career_field,
           'specializations', specialization,
           'key_skills', skills,
           'education_requirements', education,
           'interests', interests,
           'career_characteristics', traits,
           'catalog_entry_scope', 'mainstream',
           'demand', NULL,
           'ai_impact', NULL,
           'market_data_basis', 'unavailable',
           'salary_tiers', NULL,
           'salary_data_basis', 'unavailable',
           'translations', jsonb_build_object('zh-CN', jsonb_build_object(
               'title', title_zh,
               'summary', summary_zh,
               'career_field', field_zh,
               'specializations', specialization_zh,
               'key_skills', skills_zh,
               'education_requirements', education_zh
           ))
       )
FROM catalog
WHERE NOT EXISTS (SELECT 1 FROM career_roles AS existing WHERE existing.slug = catalog.slug)
ORDER BY slug
ON CONFLICT (slug) DO NOTHING;

DO $$
BEGIN
    IF (SELECT count(*) FROM career_roles) > 350 THEN
        RAISE EXCEPTION 'Career catalog expansion would exceed 350 professions';
    END IF;
END
$$;
