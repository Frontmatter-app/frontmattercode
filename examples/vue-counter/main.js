import { createApp, h, ref } from 'vue';

createApp({
  setup() {
    const count = ref(0);

    return () =>
      h('main', { class: 'card' }, [
        h('span', { class: 'chip' }, 'Vue'),
        h('p', { class: 'count' }, String(count.value)),
        h(
          'button',
          {
            type: 'button',
            onClick: () => {
              count.value += 1;
            },
          },
          'Increment',
        ),
      ]);
  },
}).mount('#app');
