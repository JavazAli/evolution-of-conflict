const demoRequested=typeof location!=='undefined'&&new URLSearchParams(location.search).get('demo')==='1';
export const CONFIG={apiUrl:'https://br-quiet-cell-bes3ggj8-classroom.compute.c-9.us-east-2.aws.neon.tech/',demo:demoRequested,publicSiteUrl:'https://javazali.github.io/evolution-of-conflict/',defaultSession:demoRequested?'demo':'d5b1c159-9d0c-4898-89c2-12dbf928a20f'};
