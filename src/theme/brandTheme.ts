import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const brandTheme = defineTheme({
  name: 'proplink',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#0F766E', '#2DD4BF'],
  },
});
