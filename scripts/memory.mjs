// Used exclusively in local development and unit tests.
export function memoryStore(){
  const polls=new Map();
  return {
    async get(id){return polls.get(id)??null;},
    async replace(id,current,next){
      if((polls.get(id)??null)!==current)return 0;
      polls.set(id,next);
      return 1;
    }
  };
}
