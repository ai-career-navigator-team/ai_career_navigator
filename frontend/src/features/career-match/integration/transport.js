import {createCareerMatchService} from '../my-matches/careerMatchService.js';
import {createComparisonService} from '../compare-careers/comparisonApi.js';
import {createDiscoveryService} from '../explore-careers/discovery.js';
import {CareerMatchApiError,getCareerMatchErrorFromStatus} from '../my-matches/careerMatchApiContract.js';

// Explicitly injected, agreed endpoints and session credentials only.
export function createTransport({url,fetcher=globalThis.fetch,getToken=async()=>null,timeoutMs=10000}={}) {
  if(typeof url!=='string'||!url.trim()||typeof fetcher!=='function'||typeof getToken!=='function'||!Number.isFinite(timeoutMs)||timeoutMs<1||timeoutMs>60000)throw new TypeError('Invalid transport configuration');
  const endpoint=new URL(url);
  if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.hash)throw new TypeError('HTTPS endpoint required');
  return async request=>{
    const controller=new AbortController();
    let timer;
    const operation=async()=>{
      const token=await getToken();
      if(controller.signal.aborted)throw new CareerMatchApiError('TIMEOUT');
      if(typeof token!=='string'||!token.trim())throw new CareerMatchApiError('UNAUTHORIZED');
      const response=await fetcher(endpoint.href,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(request),signal:controller.signal,credentials:'omit',redirect:'error',cache:'no-store'});
      if(!response.ok)throw getCareerMatchErrorFromStatus(response.status);
      try{return await response.json()}catch{throw new CareerMatchApiError('INVALID_RESPONSE')}
    };
    try{return await Promise.race([operation(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new CareerMatchApiError('TIMEOUT'))},timeoutMs)})])}
    catch(error){if(error instanceof CareerMatchApiError)throw error;throw new CareerMatchApiError('NETWORK_ERROR')}
    finally{clearTimeout(timer)}
  };
}
export function createConnectedCareerServices({match,comparison,discovery,...options}){
  const provider=url=>createTransport({...options,url});
  return Object.freeze({match:createCareerMatchService({mode:'remote',execute:provider(match)}),compare:createComparisonService(provider(comparison)),discover:createDiscoveryService(provider(discovery))});
}
