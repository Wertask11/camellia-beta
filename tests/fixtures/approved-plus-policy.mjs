/** Synthetic values for automated tests only. Never an operator decision or deploy input. */
export const fixtureConversationPolicy={approved:true,version:'LOCAL_CONTRACT_ONLY',dailyLimit:32,historyMessages:2,historyChars:12,approvedBy:'LOCAL TEST ONLY',approvedAt:'2026-11-01T00:00:00Z'};
export const fixtureAiObservation=()=>{
 const price={approved:true,currency:'JPY',sourceUrl:'https://local.invalid/pricing',checkedAt:'2026-11-01T00:00:00Z',validUntil:'2099-01-01T00:00:00Z',inputPerMillion:1,outputPerMillion:1,thinkingPerMillion:1,cachedPerMillion:0};
 return {approved:true,paidExpansionApproved:true,approvedBy:'LOCAL TEST ONLY',approvedAt:'2026-11-01T00:00:00Z',pricing:Object.fromEntries([...new Set([process.env.GEMINI_MODEL||'gemini-3.8-flash',process.env.GEMINI_FALLBACK_MODEL??'gemini-3.1-flash-lite'].filter(Boolean))].map(model=>[model,price]))};
};
export async function fixtureOffer(server,db,priceId,live){
 const {approvedConversationOffer}=await server.ssrLoadModule('/lib/billing/conversation-contract.ts');
 return approvedConversationOffer((await db.doc('camellia_admin/release_phase1/config/billing').get()).data(),priceId,live,(await db.doc('camellia_admin/release_phase1/config/ai_observation').get()).data()).offer.digest;
}
