// Application-defined taxonomy. IDs are independent of display labels.
export const industryCatalog = [
  ['technology-it', 'Technology & IT', [
    ['software-development', 'Software Development'],
    ['cybersecurity', 'Cybersecurity'],
    ['cloud-computing', 'Cloud Computing'],
    ['it-services', 'IT Services'],
    ['telecommunications', 'Telecommunications'],
  ]],
  ['artificial-intelligence-data', 'Artificial Intelligence & Data', [
    ['artificial-intelligence', 'Artificial Intelligence'],
    ['machine-learning', 'Machine Learning'],
    ['data-science', 'Data Science'],
    ['data-analytics', 'Data Analytics'],
    ['robotics', 'Robotics'],
  ]],
  ['engineering', 'Engineering', [
    ['electrical-engineering', 'Electrical Engineering'],
    ['mechanical-engineering', 'Mechanical Engineering'],
    ['civil-engineering', 'Civil Engineering'],
    ['chemical-engineering', 'Chemical Engineering'],
    ['industrial-engineering', 'Industrial Engineering'],
  ]],
  ['finance-banking', 'Finance & Banking', [
    ['banking', 'Banking'],
    ['accounting', 'Accounting'],
    ['investment', 'Investment'],
    ['insurance', 'Insurance'],
    ['fintech', 'FinTech'],
  ]],
  ['healthcare-medicine', 'Healthcare & Medicine', [
    ['medicine', 'Medicine'],
    ['nursing', 'Nursing'],
    ['dentistry', 'Dentistry'],
    ['pharmacy', 'Pharmacy'],
    ['public-health', 'Public Health'],
  ]],
  ['biotechnology-life-sciences', 'Biotechnology & Life Sciences', [
    ['biotechnology', 'Biotechnology'],
    ['genetics', 'Genetics'],
    ['biomedical-science', 'Biomedical Science'],
    ['pharmaceuticals', 'Pharmaceuticals'],
    ['clinical-research', 'Clinical Research'],
  ]],
  ['education-research', 'Education & Research', [
    ['higher-education', 'Higher Education'],
    ['teaching', 'Teaching'],
    ['academic-research', 'Academic Research'],
    ['edtech', 'EdTech'],
    ['vocational-training', 'Vocational Training'],
  ]],
  ['business-management', 'Business & Management', [
    ['consulting', 'Consulting'],
    ['human-resources', 'Human Resources'],
    ['operations', 'Operations'],
    ['project-management', 'Project Management'],
    ['entrepreneurship', 'Entrepreneurship'],
  ]],
  ['marketing-advertising', 'Marketing & Advertising', [
    ['digital-marketing', 'Digital Marketing'],
    ['branding', 'Branding'],
    ['advertising', 'Advertising'],
    ['public-relations', 'Public Relations'],
    ['market-research', 'Market Research'],
  ]],
  ['design-creative-industries', 'Design & Creative Industries', [
    ['ui-ux-design', 'UI/UX Design'],
    ['graphic-design', 'Graphic Design'],
    ['product-design', 'Product Design'],
    ['fashion-design', 'Fashion Design'],
    ['interior-design', 'Interior Design'],
  ]],
  ['media-entertainment', 'Media & Entertainment', [
    ['journalism', 'Journalism'],
    ['film', 'Film'],
    ['music', 'Music'],
    ['gaming', 'Gaming'],
    ['content-creation', 'Content Creation'],
  ]],
  ['law-legal-services', 'Law & Legal Services', [
    ['corporate-law', 'Corporate Law'],
    ['international-law', 'International Law'],
    ['criminal-law', 'Criminal Law'],
    ['compliance', 'Compliance'],
    ['intellectual-property', 'Intellectual Property'],
  ]],
  ['government-public-services', 'Government & Public Services', [
    ['public-administration', 'Public Administration'],
    ['diplomacy', 'Diplomacy'],
    ['public-policy', 'Public Policy'],
    ['public-safety', 'Public Safety'],
    ['international-relations', 'International Relations'],
  ]],
  ['manufacturing-industry', 'Manufacturing & Industry', [
    ['electronics', 'Electronics'],
    ['automotive', 'Automotive'],
    ['industrial-automation', 'Industrial Automation'],
    ['semiconductor', 'Semiconductor'],
    ['consumer-goods', 'Consumer Goods'],
  ]],
  ['energy-utilities', 'Energy & Utilities', [
    ['renewable-energy', 'Renewable Energy'],
    ['oil-gas', 'Oil & Gas'],
    ['nuclear-energy', 'Nuclear Energy'],
    ['electricity', 'Electricity'],
    ['water-management', 'Water Management'],
  ]],
  ['environment-sustainability', 'Environment & Sustainability', [
    ['environmental-science', 'Environmental Science'],
    ['climate-technology', 'Climate Technology'],
    ['conservation', 'Conservation'],
    ['waste-management', 'Waste Management'],
    ['sustainable-development', 'Sustainable Development'],
  ]],
  ['agriculture-food', 'Agriculture & Food', [
    ['agriculture', 'Agriculture'],
    ['food-science', 'Food Science'],
    ['agritech', 'AgriTech'],
    ['fisheries', 'Fisheries'],
    ['food-production', 'Food Production'],
  ]],
  ['transportation-logistics', 'Transportation & Logistics', [
    ['aviation', 'Aviation'],
    ['maritime', 'Maritime'],
    ['railways', 'Railways'],
    ['supply-chain', 'Supply Chain'],
    ['logistics', 'Logistics'],
  ]],
  ['construction-real-estate', 'Construction & Real Estate', [
    ['architecture', 'Architecture'],
    ['construction', 'Construction'],
    ['real-estate', 'Real Estate'],
    ['urban-planning', 'Urban Planning'],
    ['property-management', 'Property Management'],
  ]],
  ['hospitality-tourism', 'Hospitality & Tourism', [
    ['hotels', 'Hotels'],
    ['tourism', 'Tourism'],
    ['restaurants', 'Restaurants'],
    ['event-management', 'Event Management'],
    ['travel-services', 'Travel Services'],
  ]],
  ['retail-e-commerce', 'Retail & E-commerce', [
    ['retail', 'Retail'],
    ['e-commerce', 'E-commerce'],
    ['wholesale', 'Wholesale'],
    ['luxury-goods', 'Luxury Goods'],
    ['customer-services', 'Customer Services'],
  ]],
  ['nonprofit-social-services', 'Nonprofit & Social Services', [
    ['ngos', 'NGOs'],
    ['humanitarian-aid', 'Humanitarian Aid'],
    ['social-work', 'Social Work'],
    ['community-development', 'Community Development'],
    ['international-development', 'International Development'],
  ]]
].map(([id, label, specializations]) => ({
  id, label, specializations: specializations.map(([specializationId, specializationLabel]) => ({
    id: specializationId, label: specializationLabel
  }))
}))

export const specialIndustries = [
  { id: 'general', label: 'General / No specific industry' },
  { id: 'unsure', label: 'Not sure yet' },
  { id: 'custom', label: 'Other / Custom' }
]

const specialSpecializations = [
  { id: 'general', label: 'General' },
  { id: 'custom', label: 'Other / Custom' }
]

export function getIndustry(id) {
  return industryCatalog.find(item => item.id === id)
}

export function isKnownIndustry(id) {
  return Boolean(getIndustry(id) || specialIndustries.some(item => item.id === id))
}

export function getSpecializations(industryId) {
  const industry = getIndustry(industryId)
  return industry || industryId === 'custom'
    ? [specialSpecializations[0], ...(industry?.specializations ?? []), specialSpecializations[1]]
    : []
}

export function isKnownSpecialization(industryId, id) {
  return getSpecializations(industryId).some(item => item.id === id)
}

export function searchIndustries(query) {
  const needle = query.trim().toLocaleLowerCase()
  const industries = [...specialIndustries, ...industryCatalog]
  if (!needle) return industries

  return industries.flatMap(item => [
    ...(item.label.toLocaleLowerCase().includes(needle) ? [item] : []),
    ...(item.specializations ?? []).filter(option => option.label.toLocaleLowerCase().includes(needle))
      .map(option => ({ ...option, industryId: item.id, industryLabel: item.label }))
  ])
}
