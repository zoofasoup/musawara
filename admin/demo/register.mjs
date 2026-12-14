// Loaded into the real gateway with --import: every import of './wa.js' gets the pretend WhatsApp instead.
// whatsapp-web.js is therefore never loaded, so a demo cannot connect to WhatsApp or send anything.
import { registerHooks } from 'node:module';

const stub = new URL('./wa-stub.mjs', import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './wa.js') return { url: stub, shortCircuit: true };
    return next(specifier, context);
  },
});
