import { readFileSync } from 'fs';
import { resolve } from 'path';
import { mount } from '@vue/test-utils';
import { createTestingPinia } from '@pinia/testing';
import TestRide from './TestRide.vue';
import PageHero from '~/components/brompton/organisms/PageHero';
import { VueStorefrontTestRideFormConfigBR } from '~/types';
import { createTestRideFormConfigMock } from '~/tests/__mocks__/bloomreachVsfConfig.mock';

const mockUseMeta = jest.fn();

jest.mock('@nuxtjs/composition-api', () => {
  const originalModule = jest.requireActual('@nuxtjs/composition-api');

  return {
    __esModule: true,
    ...originalModule,
    useMeta: (meta: unknown) => mockUseMeta(meta),
  };
});

jest.mock('~/composables/useGTM', () => ({
  useGTM: () => ({ dataLayerPush: jest.fn() }),
}));

const mountTestRide = (testRideFormConfig: VueStorefrontTestRideFormConfigBR | null = null) => mount(TestRide, {
  pinia: createTestingPinia({ initialState: { bloomreachVsfConfig: { testRideFormConfig } } }),
});

const titleFromUseMeta = () => (mockUseMeta.mock.calls[0][0] as () => { title: string })().title;

const deliveredGroupWithoutAgreedFields = (): VueStorefrontTestRideFormConfigBR => {
  const group = createTestRideFormConfigMock();
  delete group.storeHeading;
  delete group.contactHeading;
  delete group.sendRequestLabel;
  delete group.heroImage;
  return group;
};

describe('TestRide.vue', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the heading, intro, three sections and Send Request in one column, in that order', () => {
    const wrapper = mountTestRide();
    const children = Array.from(wrapper.element.children);

    expect(children.map((child) => child.id || `${child.tagName.toLowerCase()}.${child.className}`)).toEqual([
      'h1.test-ride__heading',
      'div.test-ride__intro',
      'test-ride-model',
      'test-ride-closest-store',
      'test-ride-contact',
      'test-ride-submit',
    ]);
    expect(wrapper.find('.test-ride__heading').text()).toBe('Try a Brompton');
    expect(wrapper.find('.test-ride__intro').text())
      .toBe('Submit this form and the store will contact you to schedule an appointment.');
    expect(wrapper.find('#test-ride-closest-store #test-ride-map').exists()).toBe(true);
    expect(wrapper.find('#test-ride-submit').attributes('type')).toBe('button');
    expect(wrapper.find('#test-ride-submit').text()).toBe('Send Request');
    expect(wrapper.find('.page-hero').exists()).toBe(false);
    expect(wrapper.find('br-component-stub').exists()).toBe(false);
    expect(wrapper.find('img').exists()).toBe(false);
  });

  it('heads each section with its code sentence when the market has no test ride settings', () => {
    const wrapper = mountTestRide();

    expect(wrapper.find('#test-ride-model h2').text()).toBe('Which model(s) do you want to try?');
    expect(wrapper.find('#test-ride-closest-store h2').text()).toBe('Select your closest store');
    expect(wrapper.find('#test-ride-contact h2').text()).toBe('Your contact details');
  });

  it('sets the browser tab title to the page heading', () => {
    mountTestRide();

    expect(mockUseMeta).toHaveBeenCalledTimes(1);
    expect(titleFromUseMeta()).toBe('Try a Brompton');
  });

  it('does not import any Find a Store module, a shared copy reader, or the logger', () => {
    const source = readFileSync(resolve(__dirname, 'TestRide.vue'), 'utf8');

    [
      'useStoreFinder',
      'StoreFinderMap',
      'StoreFinderBTRF',
      'StoreFinder.vue',
      'sendBookTestRideEmail',
      'useTestRideCopy',
      'useLogger',
    ].forEach((forbidden) => expect(source).not.toContain(forbidden));
  });

  it('shows the market text from the test ride settings in the heading, intro, section headings and button', () => {
    const wrapper = mountTestRide({
      ...createTestRideFormConfigMock(),
      inlineCardHeading: 'Market heading',
      inlineCardBody: 'Market intro',
      heading: 'Market model heading',
      storeHeading: 'Market store heading',
      contactHeading: 'Market contact heading',
      sendRequestLabel: 'Market send label',
    });

    expect(wrapper.find('.test-ride__heading').text()).toBe('Market heading');
    expect(wrapper.find('.test-ride__intro').text()).toBe('Market intro');
    expect(wrapper.find('#test-ride-model h2').text()).toBe('Market model heading');
    expect(wrapper.find('#test-ride-closest-store h2').text()).toBe('Market store heading');
    expect(wrapper.find('#test-ride-contact h2').text()).toBe('Market contact heading');
    expect(wrapper.find('#test-ride-submit').text()).toBe('Market send label');
  });

  it('mounts the banner first with the same picture and alt text in the phone and wide slots', () => {
    const wrapper = mountTestRide(createTestRideFormConfigMock());
    const pageHero = wrapper.findComponent(PageHero);

    expect(pageHero.exists()).toBe(true);
    expect(wrapper.element.firstElementChild).toBe(pageHero.element);
    const mobileImage = pageHero.find('.page-hero__mobile-img.smartphone-only');
    const desktopImage = pageHero.find('.page-hero__desktop-img.desktop-only');
    expect(mobileImage.attributes('src')).toBe('https://cdn.example/hero.jpg?w=1&h=2');
    expect(mobileImage.attributes('alt')).toBe('Folding bike');
    expect(desktopImage.attributes('src')).toBe('https://cdn.example/hero.jpg?w=1&h=2');
    expect(desktopImage.attributes('alt')).toBe('Folding bike');
    expect(pageHero.find('.page-hero__title').exists()).toBe(false);
  });

  it('shows the delivered market text and the code sentences for fields Bloomreach does not have yet', () => {
    const wrapper = mountTestRide(deliveredGroupWithoutAgreedFields());

    expect(wrapper.find('.test-ride__heading').text()).toBe('Try a Brompton');
    expect(wrapper.find('.test-ride__intro').text()).toBe('Take a spin, see the fold, and get all your questions answered.');
    expect(wrapper.find('#test-ride-model h2').text()).toBe('Which model(s) do you want to try?');
    expect(wrapper.find('#test-ride-closest-store h2').text()).toBe('Select your closest store');
    expect(wrapper.find('#test-ride-contact h2').text()).toBe('Your contact details');
    expect(wrapper.find('#test-ride-submit').text()).toBe('Send Request');
    expect(wrapper.find('.page-hero').exists()).toBe(false);
  });

  it('sets the browser tab title from the market heading', () => {
    mountTestRide({ ...createTestRideFormConfigMock(), inlineCardHeading: 'Probefahrt' });

    expect(titleFromUseMeta()).toBe('Probefahrt');
  });

  it('renders markup in the market heading as text', () => {
    const wrapper = mountTestRide({ ...createTestRideFormConfigMock(), inlineCardHeading: '<img src=x onerror=alert(1)>Try' });
    const heading = wrapper.find('.test-ride__heading');

    expect(heading.find('img').exists()).toBe(false);
    expect(heading.text()).toContain('<img');
  });

  describe('desktop layout (BS-3901)', () => {
    const stylesheet = () => readFileSync(resolve(__dirname, 'TestRide.scss'), 'utf8');

    it('puts the map and then the store card cell in one row under the closest store heading', () => {
      const wrapper = mountTestRide();
      const section = wrapper.find('#test-ride-closest-store').element;
      const row = section.children[1];

      expect(section.children[0].tagName).toBe('H2');
      expect(row.classList.contains('test-ride__store-row')).toBe(true);
      expect(Array.from(row.children).map((child) => child.id)).toEqual(['test-ride-map', 'test-ride-store-cards']);
    });

    it('places the model, store and contact sections and Send Request in the centred band', () => {
      const wrapper = mountTestRide();

      ['#test-ride-model', '#test-ride-closest-store', '#test-ride-contact', '#test-ride-submit'].forEach((selector) => {
        expect(wrapper.find(selector).classes()).toContain('test-ride__band');
      });
    });

    it('keeps the banner outside the band so it runs the full window width', () => {
      const wrapper = mountTestRide(createTestRideFormConfigMock());
      const banner = wrapper.findComponent(PageHero);

      expect(wrapper.element.firstElementChild).toBe(banner.element);
      expect(banner.find('.page-hero').exists()).toBe(true);
      expect(banner.classes()).not.toContain('test-ride__band');
    });

    it('narrows only the contact section and Send Request', () => {
      const wrapper = mountTestRide();

      expect(wrapper.find('#test-ride-contact').classes()).toContain('test-ride__band--narrow');
      expect(wrapper.find('#test-ride-submit').classes()).toContain('test-ride__band--narrow');
      expect(wrapper.find('#test-ride-model').classes()).not.toContain('test-ride__band--narrow');
      expect(wrapper.find('#test-ride-closest-store').classes()).not.toContain('test-ride__band--narrow');
    });

    it('lays the store row out as two equal columns with the cards on the left', () => {
      const scss = stylesheet();

      ['flex-direction: row', 'gap: var(--brom-spacer-lg)', 'flex: 1 1 0', 'order: -1']
        .forEach((rule) => expect(scss).toContain(rule));
    });

    it('caps the band at 1400 pixels and centres it', () => {
      const scss = stylesheet();

      ['max-width: 1400px', 'margin-left: auto', 'margin-right: auto'].forEach((rule) => expect(scss).toContain(rule));
    });

    it('gives the heading and intro the same 1400 pixel band rule as the sections', () => {
      const scss = stylesheet();
      const beforeCap = scss.slice(0, scss.indexOf('max-width: 1400px'));
      const ruleStart = beforeCap.lastIndexOf('}') + 1;
      const selectors = beforeCap.slice(ruleStart, beforeCap.indexOf('{', ruleStart)).split(',').map((part) => part.trim());

      expect(selectors).toEqual(expect.arrayContaining(['&__heading', '&__intro', '&__band']));
    });

    it('caps the narrow column at 45rem', () => {
      expect(stylesheet()).toContain('max-width: 45rem');
    });

    it('copies neither the Find a Store list width nor a fixed map height', () => {
      const scss = stylesheet();

      ['25rem', '30rem', 'height: 300px'].forEach((rule) => expect(scss).not.toContain(rule));
    });
  });
});
