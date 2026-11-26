<template>
  <div class="test-ride">
    <PageHero
      v-if="heroImageUrl"
      :mobile-image="heroImageUrl"
      :desktop-image="heroImageUrl"
      :mobile-image-alt="heroImageAlt"
      :desktop-image-alt="heroImageAlt"
    />
    <h1 class="test-ride__heading">{{ copy.heading }}</h1>
    <div class="test-ride__intro">{{ copy.intro }}</div>
    <section id="test-ride-model" class="test-ride__section test-ride__band">
      <h2 class="test-ride__section-heading">{{ copy.modelHeading }}</h2>
    </section>
    <section id="test-ride-closest-store" class="test-ride__section test-ride__band">
      <h2 class="test-ride__section-heading">{{ copy.storeHeading }}</h2>
      <div class="test-ride__store-row">
        <div id="test-ride-map" class="test-ride__map" />
        <div id="test-ride-store-cards" class="test-ride__store-cards" />
      </div>
    </section>
    <section id="test-ride-contact" class="test-ride__section test-ride__band test-ride__band--narrow">
      <h2 class="test-ride__section-heading">{{ copy.contactHeading }}</h2>
    </section>
    <button
      id="test-ride-submit"
      type="button"
      class="sf-button test-ride__submit test-ride__band test-ride__band--narrow"
    >
      {{ copy.sendRequestLabel }}
    </button>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, useMeta } from '@nuxtjs/composition-api';
import { storeToRefs } from 'pinia';
import { useBloomreachVsfConfigStore } from '~/stores';
import PageHero from '~/components/brompton/organisms/PageHero';
import getImageUrlFromBR, { getImageAltFromBR } from '~/helpers/getImageUrlFromBR';

export default defineComponent({
  name: 'TestRide',
  components: {
    PageHero
  },
  head: {},
  setup() {
    const { testRideFormConfig } = storeToRefs(useBloomreachVsfConfigStore());

    const copy = computed(() => ({
      heading: testRideFormConfig.value?.inlineCardHeading || 'Try a Brompton',
      intro: testRideFormConfig.value?.inlineCardBody || 'Submit this form and the store will contact you to schedule an appointment.',
      modelHeading: testRideFormConfig.value?.heading || 'Which model(s) do you want to try?',
      storeHeading: testRideFormConfig.value?.storeHeading || 'Select your closest store',
      contactHeading: testRideFormConfig.value?.contactHeading || 'Your contact details',
      sendRequestLabel: testRideFormConfig.value?.sendRequestLabel || 'Send Request'
    }));
    const heroImageUrl = computed(() => getImageUrlFromBR(testRideFormConfig.value?.heroImage));
    const heroImageAlt = computed(() => getImageAltFromBR(testRideFormConfig.value?.heroImage));

    useMeta(() => ({ title: copy.value.heading }));

    return {
      copy,
      heroImageUrl,
      heroImageAlt
    };
  }
});
</script>

<style lang="scss" scoped>
@import './TestRide.scss';
</style>
