export const MAX_JSON_BODY_BYTES=20_000_000;

/** Decode one UTF-8 stream; HTTP chunk boundaries need not be character boundaries. */
export async function readJsonBody(chunks:AsyncIterable<Uint8Array>,maxBytes=MAX_JSON_BODY_BYTES){
  const decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
  for await(const chunk of chunks){
    bytes+=chunk.byteLength;
    if(bytes>maxBytes)throw new Error('Request exceeds 20 MB.');
    text+=decoder.decode(chunk,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}
