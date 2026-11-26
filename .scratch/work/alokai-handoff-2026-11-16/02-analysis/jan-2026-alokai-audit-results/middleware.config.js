const RegistrationService = require('integrations').RegistrationService;
const LoginService = require('integrations').LoginService;
const ResetPasswordService = require('integrations').ResetPasswordService;
const MyAccountService = require('integrations').MyAccountService;
const HostedCheckoutService = require('integrations').HostedCheckoutService;
const InventoryCheckService = require('integrations').InventoryCheckService;
const OrderService = require('integrations').OrderService;
const ConfigurationService = require('integrations').ConfigurationService;
const BrandService = require('integrations').BrandService;
const updateCustomer = require('integrations').updateCustomer;
const NorthbeamService = require('integrations').NorthbeamService;
const CategoryService = require('integrations').CategoryService;
const getProductImages = require('integrations').getProductImages;

require('dotenv').config();
const path = require('path');
const BigCommerceGqlService = require('integrations').BigCommerceGqlService;

module.exports = {
  integrations: {
    bigcommerce: {
      location: '@vsf-enterprise/bigcommerce-api/server',
      configuration: {
        sdkSettings: {
          logLevel: 'info',
          clientId: process.env.BIGCOMMERCE_API_CLIENT_ID,
          secret: process.env.BIGCOMMERCE_API_CLIENT_SECRET,
          callback: process.env.BIGCOMMERCE_API_URL,
          storeHash: process.env.BIGCOMMERCE_STORE_ID,
          accessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
          guestToken: process.env.BIGCOMMERCE_STORE_GUEST_TOKEN,
          tradePlatformUrl: process.env.TRADE_PLATFORM_URL,
          tradePlatformUserName: process.env.TRADE_PLATFORM_USER_NAME,
          tradePlatformPassword: process.env.TRADE_PLATFORM_PASSWORD,
          ottTokenExpiryTime: process.env.OTT_TOKEN_EXPIRY_TIME, // '10m' | '1h' | '1d'
          sendgridApiKey: process.env.SENDGRID_API_KEY,
          randemRetailApiUrl: process.env.NUXT_ENV_RANDEM_RETAIL_API_URL,
          randemRetailApiKey: process.env.NUXT_ENV_RANDEM_RETAIL_API_KEY,
          randemRetailTimeout: process.env.NUXT_ENV_RANDEM_RETAIL_API_TIMEOUT,
          bcGraphQlTokenValidDuration: process.env.BIGCOMMERCE_GRAPHQL_TOKEN_VALID_DURATION, // default is 6000 (seconds)
          bcMetafieldsPaginationLimit: process.env.BIGCOMMERCE_METAFIELD_PAGINATION_LIMIT, // default is 4 pages (200 metafields)
          bcMetafieldsDefaultLocale: process.env.BIGCOMMERCE_METAFIELD_DEFAULT_LOCALE, // default is en_US
          bcProductsPaginationLimit: process.env.BIGCOMMERCE_PRODUCTS_PAGINATION_LIMIT, // default 10 products
          responseType: 'json',
          headers: { 'Accept-Encoding': '*' },
        },
        jwtTokenExpirationDays: 2,
        secureCookies: process.env.NODE_ENV === 'production',
        passwordRegEx: new RegExp(/^(?=.*[A-Za-z])(?=.*\d)(?=.*[!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~£])[A-Za-z\d!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~£]{7,}$/i)
      },
      extensions: (extensions) => [
        ...extensions,
        {
          name: 'trading-platform-extension',
          extendApiMethods: {
            async createCustomer(context, params) {
              const service = new RegistrationService();
              return await service.register(context);
            },
            async updateCustomer(context, params) {
              return await updateCustomer(context, params);
            },
            async loginCustomer(context, params) {
              const service = new LoginService();
              return await service.login(context, params);
            },
            async validateToken(context, params) {
              const service = await ResetPasswordService.getInstance(context);
              return service.validateToken(context, params);
            },
            async resetPassword(context, params) {
              const service = await ResetPasswordService.getInstance(context);
              return service.resetPassword(context, params);
            },
            async resetPasswordRequest(context, params) {
              const service = await ResetPasswordService.getInstance(context);
              return await service.createPasswordRequest(context);
            },
            async updateCustomerPassword(context, params) {
              const service = await MyAccountService.getInstance();
              return await service.updateCustomerPassword(context, params);
            },
            async checkoutLogin(context, params) {
              const service = await HostedCheckoutService.getInstance();
              return await service.getHostedCheckoutRedirect(context, params);
            },
            async inventoryCheck(context, params) {
              const service = await InventoryCheckService.getInstance();
              return await service.inventoryCheck(context, params);
            },
            async updateOrder(context, params) {
              const service = new OrderService();
              return await service.updateOrder(context, params);
            },
            async getOrderShipments(context, params) {
              const service = new OrderService();
              return await service.getOrderShipments(context, params);
            },
            async config(context) {
              const service = ConfigurationService.getInstance();
              return await service.getConfig(context);
            },
            async getAllBrands(context) {
              const service = new BrandService();
              return await service.getAllBrands(context);
            },
            async getMetafields(context, params) {
              const service = await BigCommerceGqlService.getInstance(context);
              return await service.getProductMetafields(context, params);
            },
            async getNorthbeamHash(context, params) {
              const service = new NorthbeamService();
              return await service.getCustomerHashFromOrder(context, params);
            },
            async getProductsCustom(context, params) {
              const service = await BigCommerceGqlService.getInstance(context);
              return await service.getProducts(context, params);
            },
            async getAllCategoryConfigMetafields(context, params) {
              const service = CategoryService.getInstance();
              return await service.getAllCategoryConfigMetafields(context, params);
            },
            async getProductImages(context, params) {
              return await getProductImages(context, params);
            },
            async getProductById(context, params) {
              const service = await BigCommerceGqlService.getInstance(context);
              return await service.getProductById(context, params);
            },
            async searchByQuery(context, params) {
              const service = await BigCommerceGqlService.getInstance(context);
              return await service.searchByQuery(context, params);
            },
            async getFiltersAndValues(context, params) {
              const service = await BigCommerceGqlService.getInstance(context);
              return await service.getFiltersAndValues(context, params);
            },
            async getProductsForPLP(context, params) {
              const service = await BigCommerceGqlService.getInstance(context);
              return await service.getProductsForPLP(context, params);
            }
          }
        }
      ]
    },
    salesforce: {
      location: path.resolve(__dirname, 'integrations/dist/salesforce/index.js'),
      configuration: {
        salesforceClientId: process.env.SALESFORCE_API_CLIENT_ID,
        salesforceClientSecret: process.env.SALESFORCE_API_CLIENT_SECRET,
        salesforceAuthUrl: process.env.SALESFORCE_API_AUTH_URL,
        salesforceAPIUrl: process.env.SALESFORCE_API_URL,
        salesforceUsername: process.env.SALESFORCE_API_USERNAME,
        salesforcePassword: process.env.SALESFORCE_API_PASSWORD,
      },
    },
    bikeRegistration: {
      location: path.resolve(__dirname, 'integrations/dist/bikeRegistration/index.js'),
      configuration: {
        tradePlatformUrl: process.env.TRADE_PLATFORM_URL,
        tradePlatformUsername: process.env.TRADE_PLATFORM_USER_NAME,
        tradePlatformPassword: process.env.TRADE_PLATFORM_PASSWORD,
      },
    },
    cycleScheme: {
      location: path.resolve(__dirname, 'integrations/dist/cycleScheme/index.js'),
      configuration: {
        bigCommerceUrlV2: process.env.BIGCOMMERCE_API_URL_V2,
        bigCommerceUrlV3: process.env.BIGCOMMERCE_API_URL,
        accessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
        cycleSchemeUrl: process.env.CYCLE_SCHEME_URL,
        cycleSchemeClientId: process.env.CYCLE_SCHEME_CLIENT_ID,
        cycleSchemeClientSecret: process.env.CYCLE_SCHEME_CLIENT_SECRET,
      },
    },
    backInStock: {
      location: path.resolve(__dirname, 'integrations/dist/backInStock/index.js'),
      configuration: {
        backInStockUrl: process.env.BACK_IN_STOCK_URL,
        backInStockApiKey: process.env.BACK_IN_STOCK_API_KEY,
        exponeaTrackingToken: process.env.NUXT_ENV_EXPONEA_TRACKING_TOKEN,
        exponeaApiUrl: process.env.EXPONEA_API_URL,
        exponeaApiKeyId: process.env.EXPONEA_API_KEY_ID,
        exponeaApiSecret: process.env.EXPONEA_API_SECRET,
        env: process.env.NUXT_ENV_NAME
      }
    },
    jobRad: {
      location: path.resolve(__dirname, 'integrations/dist/jobRad/index.js'),
      configuration: {
        bigCommerceUrlV2: process.env.BIGCOMMERCE_API_URL_V2,
        accessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
      },
    },
    storeContact: {
      location: path.resolve(__dirname, 'integrations/dist/storeContact/index.js'),
      configuration: {
        bigCommerceUrlV2: process.env.BIGCOMMERCE_API_URL_V2,
        bigCommerceUrlV3: process.env.BIGCOMMERCE_API_URL,
        accessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
        sendgridApiKey: process.env.SENDGRID_API_KEY
      },
    },
    subscription: {
      location: path.resolve(__dirname, 'integrations/dist/subscription/index.js'),
      configuration: {
        rrSubscriptionApiUrl: process.env.RR_SUBSCRIPTION_API_URL,
        rrSubscriptionApiKey: process.env.RR_SUBSCRIPTION_API_KEY,
        bigCommerceUrlV2: process.env.BIGCOMMERCE_API_URL_V2,
        bigCommerceUrlV3: process.env.BIGCOMMERCE_API_URL,
        accessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
        bigcommerceClientSecret: process.env.BIGCOMMERCE_API_CLIENT_SECRET,
      },
    },
    verification: {
      location: path.resolve(__dirname, 'integrations/dist/verification/index.js'),
      configuration: {
        bigCommerceUrlV3: process.env.BIGCOMMERCE_API_URL,
        accessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
        bigcommerceClientSecret: process.env.BIGCOMMERCE_API_CLIENT_SECRET,
        onfidoApiUrl: process.env.ONFIDO_API_URL,
        onfidoApiKey: process.env.ONFIDO_API_KEY,
        onfidoApiTimeout: process.env.ONFIDO_API_TIMEOUT
      },
    },
    adyen: {
      location: path.resolve(__dirname, 'integrations/dist/adyen/index.js'),
      configuration: {
        adyenApiKey: process.env.ADYEN_API_KEY,
        bigCommerceUrlV3: process.env.BIGCOMMERCE_API_URL,
        bigCommerceApiAccessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
        bigcommerceClientSecret: process.env.BIGCOMMERCE_API_CLIENT_SECRET
      },
    },
    exponea: {
      location: path.resolve(__dirname, 'integrations/dist/exponea/index.js'),
      configuration: {
        exponeaTrackingToken: process.env.NUXT_ENV_EXPONEA_TRACKING_TOKEN,
        exponeaApiUrl: process.env.EXPONEA_API_URL,
        exponeaApiKeyId: process.env.EXPONEA_API_KEY_ID,
        exponeaApiSecret: process.env.EXPONEA_API_SECRET
      },
    },
    testRide: {
      location: path.resolve(__dirname, 'integrations/dist/testRide/index.js'),
      configuration: {
        testRideEmailTemplateId: process.env.TEST_RIDE_EMAIL_TEMPLATE_ID,
        testRideApiUrl: process.env.TEST_RIDE_API_URL,
        testRideApiKey: process.env.TEST_RIDE_API_KEY,
        exponeaTrackingToken: process.env.NUXT_ENV_EXPONEA_TRACKING_TOKEN,
        exponeaApiUrl: process.env.EXPONEA_API_URL,
        exponeaApiKeyId: process.env.EXPONEA_API_KEY_ID,
        exponeaApiSecret: process.env.EXPONEA_API_SECRET,
        bigCommerceUrlV3: process.env.BIGCOMMERCE_API_URL,
        bigCommerceAccessToken: process.env.BIGCOMMERCE_API_ACCESS_TOKEN,
        env: process.env.NUXT_ENV_NAME
      }
    }
  },
};
