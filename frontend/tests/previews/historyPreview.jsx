import {createRoot} from 'react-dom/client'
import {useState} from 'react'
import AnalysisHistory from '../../src/components/opportunity-hub/analysis/AnalysisHistory.jsx'
import {createAnalysisHistory} from '../../src/services/opportunity-analyzer/history.js'
import {createTestAnalysisProvider} from '../fixtures/opportunity-analyzer/testProvider.js'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'
import './historyPreview.css'
const provider=createTestAnalysisProvider(),capabilities=provider.getCapabilities()
export default function Preview(){
  const [revision,setRevision]=useState(0),[message,setMessage]=useState('');
  const store=createAnalysisHistory(localStorage,'development-preview',provider,capabilities);
  return <main className="opportunity-analysis-preview history-preview" data-theme={new URLSearchParams(location.search).get('theme')==='dark'?'dark':'light'}><p>DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA</p>

    <button onClick={async()=>{

      if(!window.confirm('Save synthetic source and results on this browser?'))return;
      try{
        const description='Synthetic history example. Applications are open.';
        const request={requestId:crypto.randomUUID(),createdAt:new Date().toISOString(),category:null,outputLanguage:'en',requestedSections:['overview','requirements'],source:{originalDescription:description,normalizedDescription:description},metadata:{},personalization:{availabilityVerified:false,requestedSources:[],availableSources:[]}};
        const response=await provider.analyze(request);
        store.save({title:'Synthetic analysis',request,result:response.result},true);
        setRevision(v=>v+1);
        setMessage('Saved synthetic analysis.')

      }catch{setMessage('Unable to save analysis.')}}}>Save synthetic analysis</button>
    <p role="status">{message}</p>
    <AnalysisHistory key={revision} store={store} provider={provider} capabilities={capabilities}/>
  </main>
}
if(import.meta.env.DEV)createRoot(document.getElementById('root')).render(<Preview/> )
