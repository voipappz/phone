// VoipAppz phone in an Angular app (standalone component, Angular 17 or later).
import { Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

const PHONE = 'https://voipappz.github.io';

@Component({
  selector: 'app-phone-panel',
  template: `
    <div style="display: flex; gap: 24px; align-items: flex-start">
      <iframe #frame title="Phone" allow="microphone; autoplay" [src]="src"
        style="border: 0; border-radius: 12px; width: 340px; height: 620px"></iframe>
      <div>
        <button type="button" [disabled]="!ready()" (click)="dial('100')">Call Dana (100)</button>
        <p role="status">{{ call() ? call().remote + ': ' + call().state : ready() ? 'Ready' : 'Sign in on the phone' }}</p>
      </div>
    </div>
  `,
})
export class PhonePanel {
  // Angular needs an iframe address marked as trusted. This one is fixed, not user input.
  src = inject(DomSanitizer).bypassSecurityTrustResourceUrl(`${PHONE}/phone/frame.html?origin=${window.location.origin}`);
  frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');
  ready = signal(false);
  call = signal<any>(null);

  // The phone reports sign-in and every call.
  @HostListener('window:message', ['$event'])
  onMessage(event: MessageEvent) {
    if (event.origin !== PHONE || event.source !== this.frame().nativeElement.contentWindow) return;
    if (event.data.type === 'voipappz-status') this.ready.set(event.data.ready);
    if (event.data.type === 'voipappz-call') this.call.set(event.data.call);
  }

  // Click to call.
  dial(number: string) {
    this.frame().nativeElement.contentWindow!.postMessage({ type: 'voipappz-dial', number }, PHONE);
  }
}
