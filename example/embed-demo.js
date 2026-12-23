import { mountPhone } from '@voipappz/phone/embed';
import { fetchPhoneToken } from './get-phone-token.js';

mountPhone(document.getElementById('phone'), {
  getPhoneToken: fetchPhoneToken,
  diagnostics: true,
});
