import { gameCss } from '../../games';
export const GET = () => new Response(gameCss, { headers: { 'Content-Type': 'text/css' } });
