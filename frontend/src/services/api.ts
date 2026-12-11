export async function checkBackend(signal: AbortSignal) {
  const url=import.meta.env.VITE_API_URL
  if(!url)return false
  const response=await fetch(`${url.replace(/\/$/,'')}/api/health`,{signal})
  return response.ok && (await response.json()).status==='ok'
}
