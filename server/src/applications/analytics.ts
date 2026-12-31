export const stages=["saved","preparing","applied","assessment","interview","offer","rejected","withdrawn"] as const;
export type Stage=typeof stages[number];
type Application={stage:Stage;applied_at?:Date|string|null;events:{to:Stage;at:Date|string}[]};
export function summarize(applications:Application[]) {
  const byStage=Object.fromEntries(stages.map(s=>[s,0])) as Record<Stage,number>;
  let applied=0,interviewed=0,offers=0;
  for(const app of applications){
    byStage[app.stage]++;
    const reached=new Set(app.events.map(e=>e.to));
    if(app.applied_at||reached.has("applied")) {
      applied++;
      if(reached.has("interview")){interviewed++;if(reached.has("offer"))offers++;}
    }
  }
  return {total:applications.length,byStage,pending:byStage.applied+byStage.assessment+byStage.interview,
    applied,interviewed,offersAfterInterview:offers,applicationToInterview:{numerator:interviewed,denominator:applied,percent:applied?Math.round(1000*interviewed/applied)/10:null},
    interviewToOffer:{numerator:offers,denominator:interviewed,percent:interviewed?Math.round(1000*offers/interviewed)/10:null},
    scope:"All tracked applications; conversion rates include only explicitly recorded milestones."};
}
