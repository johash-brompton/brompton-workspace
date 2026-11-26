import axios, { AxiosError, AxiosInstance } from 'axios';
import { BigCommerceSettings } from './types';

export const BIGCOMMERCE_API_HOST = 'https://api.bigcommerce.com';

const clients = new Map<string, AxiosInstance>();

/**
 * One axios instance per store/token, reused across requests.
 * Auth: https://docs.bigcommerce.com/developer/docs/start/authentication/api-accounts
 */
export const getRestClient = (settings: BigCommerceSettings): AxiosInstance => {
  const { storeHash, accessToken } = settings;
  if (!storeHash || !accessToken) {
    throw new Error('BigCommerce storeHash and accessToken must be configured');
  }

  const key = `${storeHash}:${accessToken}`;
  if (!clients.has(key)) {
    const client = axios.create({
      baseURL: `${BIGCOMMERCE_API_HOST}/stores/${storeHash}/v3`,
      headers: {
        'X-Auth-Token': accessToken,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      }
    });
    client.interceptors.response.use(undefined, withBigCommerceErrorDetails);
    clients.set(key, client);
  }

  return clients.get(key);
};

/**
 * Puts BigCommerce's error body into the message, which the middleware logs and returns for 4xx responses.
 * `error.response` is kept, so the middleware still maps the upstream status code.
 */
export const withBigCommerceErrorDetails = (error: AxiosError): Promise<never> => {
  if (error?.response) {
    const { status, data } = error.response;
    const body = typeof data === 'string' ? data : JSON.stringify(data);
    error.message = `BigCommerce API responded ${status}: ${body}`;
  }

  return Promise.reject(error);
};

export const includeQuery = (include?: string): string =>
  include ? `?include=${encodeURIComponent(include)}` : '';
