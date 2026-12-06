export function createTestSectionData(id, category) {
  if (id === 'overview') {
    return {
      schemaVersion: 1,
      category,
      fields: {
        summary: [{
          value: 'Test fixture only.',
          provenance: 'provider_finding',
          certainty: 'unverified',
          evidenceRefs: []
        }]
      }
    }
  }

  if (id === 'requirements') {
    return {
      schemaVersion: 1,
      items: [{
        id: 'test-requirement',
        category: 'other',
        description: 'Test fixture only.',
        importance: 'unspecified',
        provenance: 'provider_finding',
        certainty: 'unverified',
        evidenceRefs: []
      }]
    }
  }

  return { synthetic: true, message: 'Test fixture only.' }
}
