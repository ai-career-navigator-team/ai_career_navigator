import {createComparisonService} from './comparisonApi.js';
export function createComparisonProcessor(engine = createComparisonService()) {
  let revision = 0;
  return {
    cancel() { revision++; },
    async run(ids) {
      const token = ++revision;
      try {
        const result = await Promise.resolve().then(() => engine([...ids]));
        return token === revision ? {status:'success', result} : {status:'cancelled'};
      } catch {
        return token === revision ? {status:'error'} : {status:'cancelled'};
      }
    },
  };
}
