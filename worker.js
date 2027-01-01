// The Wrong Way Worker. paulbordjadze.com hands it every /wrong-way/ request (a service binding in the site's
// Worker); each idea/ branch's preview serves it at its own workers.dev address. server.js does the work.
import { WorkerEntrypoint } from 'cloudflare:workers';
import { signInCookie, wrongWay, WrongWayRoom } from './server.js';

export { WrongWayRoom };

// The owner's way in without the password: the site's Worker calls this after checking the owner's own sign-in
// (paulbordjadze.com/everything/open/wrong-way). A named entrypoint can only be reached through a service binding
// that names it, so no address on the internet, a preview's included, leads here.
export class Door extends WorkerEntrypoint {
  signIn() { return signInCookie(this.env); }
}

const notFound = () => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/') return Response.redirect(new URL('/wrong-way/', url), 302); // a preview's bare address
    if (url.pathname === '/wrong-way' || url.pathname.startsWith('/wrong-way/')) return wrongWay(request, env, url, { notFound });
    return notFound();
  },
};
