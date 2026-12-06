import { useId, useState } from 'react'
import { ArrowDown, ArrowUp, LayoutTemplate } from 'lucide-react'
import TemplateSelection from '../TemplateSelection'
import DesignPanel from './design/DesignPanel'
import { DEFAULT_TEMPLATE_ID, getTemplateById } from './templates/templateCatalog'
import CVPreview from './preview/CVPreview'
import InternationalPanel from './international/InternationalPanel'
import SectionsPanel from './sections/SectionsPanel'
import StudioNavigation from './StudioNavigation'
import '../../../../styles/cv-design-studio.css'

const panels = {
  templates: {
    title: 'Templates',
    description: 'Choose a professional template that matches your career goals.'
  },
  design: {
    title: 'Design',
    description: 'Customize the appearance of your CV.'
  },
  sections: {
    title: 'Sections',
    description: 'Edit, arrange, and manage the sections in your CV.'
  },
  international: {
    title: 'International Format',
    description: 'Adapt your CV to the language and recruitment conventions of your target country.'
  }
}

export default function CVDesignStudio({ cvData, exportTitle, onChange, onDesignChange, onDataChange, validateStep, onSectionEditingChange, sectionEditing, onPhotoPendingChange, photoPending }) {
  const [activePanel, setActivePanel] = useState('templates')

  function changePanel(panelId) {
    if (panelId === activePanel) return
    if (sectionEditing && !window.confirm('Discard the unconfirmed section edit?')) return
    if (photoPending && !window.confirm('Leave before the photo finishes loading?')) return
    setActivePanel(panelId)
  }

  const id = useId()
  const panelId = `${id}-panel`
  const panelTitleId = `${id}-panel-title`
  const previewTitleId = `${id}-preview-title`

  function focusHeading(headingId) {
    const heading = document.getElementById(headingId)
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'start' })
  }
  const panel = panels[activePanel]
  const template = getTemplateById(cvData.template) ?? getTemplateById(DEFAULT_TEMPLATE_ID)

  return (
    <section className="cv-studio" aria-labelledby={`${id}-title`}>
      <header className="cv-form-section-header">
        <LayoutTemplate size={24} aria-hidden="true" />
        <div>
          <h2 id={`${id}-title`}>CV Design Studio</h2>
          <p>Template &amp; Create</p>
        </div>
      </header>

      <StudioNavigation
        activePanel={activePanel}
        onPanelChange={changePanel}
        panelId={panelId}
      />

      <button type="button" className="cv-studio-jump" onClick={() => focusHeading(previewTitleId)}>
        <ArrowDown size={16} aria-hidden="true" />
        Jump to preview
      </button>

      <div className="cv-studio-workspace">
        <section className="cv-studio-panel" data-panel={activePanel} id={panelId} aria-labelledby={panelTitleId}>
          <h3 id={panelTitleId} tabIndex={-1}>{panel.title}</h3>
          <p>{panel.description}</p>

          {activePanel === 'templates' && (
            <TemplateSelection selectedTemplate={cvData.template} onChange={onChange} />
          )}
          {activePanel === 'design' && (
            <DesignPanel template={template} overrides={cvData.design} onChange={onDesignChange} onPhotoPendingChange={onPhotoPendingChange} />
          )}
          {activePanel === 'sections' && (
            <SectionsPanel cvData={cvData} template={template} onChange={onDataChange} validateStep={validateStep} onEditingChange={onSectionEditingChange} />
          )}
          {activePanel === 'international' && (
            <InternationalPanel cvData={cvData} template={template} onChange={onDataChange} />
          )}
        </section>

        <CVPreview cvData={cvData} template={template} exportTitle={exportTitle} titleId={previewTitleId} />
      </div>

      <button type="button" className="cv-studio-jump" onClick={() => focusHeading(panelTitleId)}>
        <ArrowUp size={16} aria-hidden="true" />
        Back to editing
      </button>
    </section>
  )
}
