// Local Node tools must use the cloud HTTPS proxy for scoped HTTP secrets.
import * as http from 'node:http';
if (process.env.HTTPS_PROXY || process.env.https_proxy) {
  http.setGlobalProxyFromEnv?.();
}
