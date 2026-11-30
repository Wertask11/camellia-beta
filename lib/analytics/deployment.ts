declare const __CAMELLIA_BUILD_SHA__:string|undefined;
declare const __CAMELLIA_DEPLOYMENT__:string|undefined;
declare const __CAMELLIA_RELEASE_VERSION__:string|undefined;
/** Public build metadata only. Never include URLs, tokens or the user's identifier. */
export function analyticsDeployment(){
 const sha=typeof __CAMELLIA_BUILD_SHA__==='string'?__CAMELLIA_BUILD_SHA__:'';
 const deployment=typeof __CAMELLIA_DEPLOYMENT__==='string'?__CAMELLIA_DEPLOYMENT__:'';
 const version=typeof __CAMELLIA_RELEASE_VERSION__==='string'?__CAMELLIA_RELEASE_VERSION__:'beta';
 return {application:'camellia',build_sha:/^[a-f0-9]{40}$/.test(sha)?sha:'unknown',deployment:['production','preview','development'].includes(deployment)?deployment:'unknown',release_version:/^[a-zA-Z0-9._-]{1,40}$/.test(version)?version:'beta'};
}
/** Preserve event-time tags; restored or queued legacy events are never renamed as the new release. */
export function analyticsEventDeployment(properties:Record<string,unknown>){
 return {application:'camellia',build_sha:typeof properties.build_sha==='string'&&/^[a-f0-9]{40}$/.test(properties.build_sha)?properties.build_sha:'unknown',deployment:['production','preview','development'].includes(String(properties.deployment))?String(properties.deployment):'unknown',release_version:typeof properties.release_version==='string'&&/^[a-zA-Z0-9._-]{1,40}$/.test(properties.release_version)?properties.release_version:'legacy'};
}
