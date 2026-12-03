import {describe,expect,it} from "vitest";
import {scoreCompetency,validEvidenceReference} from "./competency-verification.js";
describe("competency verification",()=>{
 it("calculates a deterministic weighted score and required gaps",()=>{expect(scoreCompetency([{key:"safe",weight:2,required:true},{key:"quality",weight:1,required:true},{key:"optional",weight:1,required:false}],[{criterionKey:"safe",rating:4},{criterionKey:"quality",rating:2}])).toEqual({score:3.33,requiredMissing:[]});});
 it("reports missing required criteria and scores only supplied criteria",()=>{expect(scoreCompetency([{key:"a",weight:1,required:true},{key:"b",weight:1,required:true}],[{criterionKey:"a",rating:5}])).toEqual({score:5,requiredMissing:["b"]});});
 it("accepts opaque private-storage references and rejects public URLs or traversal",()=>{expect(validEvidenceReference("vault://tenant/evidence/abc123")).toBe(true);expect(validEvidenceReference("https://example.com/file")).toBe(false);expect(validEvidenceReference("s3://bucket/../secret")).toBe(false);});
});
