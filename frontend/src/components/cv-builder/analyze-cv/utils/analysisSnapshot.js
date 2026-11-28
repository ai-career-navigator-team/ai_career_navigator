import { sectionContent } from '../../create-cv/studio/export/docxSectionRenderer'
import { getLocalization } from '../../create-cv/studio/international/localizationUtils'
import { getDocumentContacts, getDocumentSectionTitle, getVisibleHistoryEntries } from '../../create-cv/studio/preview/documentContent'
import { getSavedDocument } from '../../create-cv/studio/preview/savedDocument'
import { getSectionGroups } from '../../create-cv/studio/sections/sectionDefaults'

const hasText = value => typeof value === 'string' && Boolean(value.trim())

// Call with an owned record freshly resolved by the repository before any future submission.
export function createAnalysisSnapshot(record) {
  if (record?.status !== 'completed' || !hasText(record.id) ||
      (record.title != null && typeof record.title !== 'string') || !record.data?.basicInformation ||
      typeof record.data.basicInformation !== 'object' || Array.isArray(record.data.basicInformation)) return null

  const { cvData, template, design } = getSavedDocument(record)
  const localization = getLocalization(cvData.international)
  const groups = getSectionGroups(cvData, template.layout, design.columns)
  const { fullName, jobTitle, careerLevel } = cvData.basicInformation
  const contacts = getDocumentContacts(cvData.basicInformation, localization)
  if ([fullName, jobTitle, careerLevel, ...Object.values(contacts)]
    .some(value => value != null && typeof value !== 'string')) return null
  const personal = Object.fromEntries(Object.entries({
    heading: cvData.sections?.settings?.personal?.title,
    fullName, jobTitle, careerLevel,
    ...contacts
  }).filter(([, value]) => hasText(value)))
  const visibleData = {
    ...cvData,
    workExperience: getVisibleHistoryEntries(cvData.workExperience ?? []),
    education: getVisibleHistoryEntries(cvData.education ?? [], true)
  }

  const getVisible = column => groups[column].flatMap(item => {
    if (item.hidden) return []
    const content = sectionContent(visibleData, item.id, template.layout, localization)
    if (!content.blocks?.length && !content.entries?.length) return []
    return [{
      id: item.id,
      heading: getDocumentSectionTitle(item, cvData.sections?.settings, localization),
      column,
      ...content
    }]
  })
  const main = getVisible('main')
  const sidebar = getVisible('sidebar')
  const sections = template.layout.sidebarPosition === 'left' ? [...sidebar, ...main] : [...main, ...sidebar]
  if (!sections.length && !Object.keys(personal).some(key => key !== 'heading')) return null

  const { accent, fontFamily, fontSize, lineSpacing, margins, pageSize, columns } = design
  return {
    localCVId: record.id,
    revision: record.updatedAt ?? record.createdAt ?? null,
    personal,
    sections,
    template: { id: template.id, header: template.layout.header, sectionStyle: template.layout.sectionStyle,
      entryStyle: template.layout.entryStyle, sidebarPosition: template.layout.sidebarPosition },
    formatting: { accent, fontFamily, fontSize, lineSpacing, margins, pageSize, columns },
    language: localization.locale,
    international: {
      targetCountry: cvData.international?.targetCountry ?? cvData.basicInformation.targetCountry ?? null,
      regionalFormat: cvData.international?.regionalFormat ?? null,
      direction: localization.direction,
      dateFormat: localization.dateFormat,
      phoneFormat: localization.phoneFormat,
      addressFormat: localization.addressFormat,
      headings: localization.headings,
      labels: localization.labels
    }
  }
}

export function isEligibleSavedCV(record) {
  try {
    return Boolean(createAnalysisSnapshot(record))
  } catch {
    return false
  }
}
