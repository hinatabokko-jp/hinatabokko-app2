/* =========================================
   CINEMATIC PROMPT STUDIO
   STYLE SHEET
========================================= */

:root {
  --bg: #10101c;
  --bg-deep: #090a13;
  --panel: #191a2b;
  --panel-light: #22243a;
  --panel-hover: #292b43;

  --gold: #d8bd82;
  --gold-light: #f3dfad;
  --gold-dark: #9c8050;

  --text: #f1f0ec;
  --text-sub: #aaa9b5;
  --text-muted: #77788c;

  --border: rgba(216,189,130,0.18);
  --glass: rgba(255,255,255,0.035);

  --shadow: 0 12px 35px rgba(0,0,0,0.25);

  --radius: 14px;
  --transition: 0.3s ease;
}


/* =========================================
   BASIC RESET
========================================= */

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  scroll-behavior: smooth;
}

body {
  min-height: 100vh;
  background:
    radial-gradient(
      ellipse at 50% 0%,
      #25233d 0%,
      #121321 42%,
      #090a13 100%
    );
  color: var(--text);
  font-family:
    "Segoe UI",
    "Yu Gothic",
    "Meiryo",
    sans-serif;
  letter-spacing: 0.035em;
}

button,
input,
textarea,
select {
  font: inherit;
}

button {
  cursor: pointer;
}

button:focus-visible,
input:focus-visible,
textarea:focus-visible,
select:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 3px;
}

[hidden] {
  display: none !important;
}


/* =========================================
   INTRO SCREEN
========================================= */

.intro-screen {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  background:
    radial-gradient(
      ellipse at center,
      #302a4b 0%,
      #17182b 45%,
      #080912 100%
    );
}

.intro-background {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      circle at 50% 45%,
      rgba(218,187,127,0.13),
      transparent 38%
    );
}

.intro-background::before,
.intro-background::after {
  content: "";
  position: absolute;
  width: 600px;
  height: 600px;
  border-radius: 50%;
  border: 1px solid rgba(216,189,130,0.08);
  top: 50%;
  left: 50%;
  transform: translate(-50%,-50%);
}

.intro-background::after {
  width: 850px;
  height: 850px;
  border-color: rgba(216,189,130,0.04);
}

.intro-content {
  position: relative;
  z-index: 2;
  text-align: center;
  padding: 30px;
  animation: introAppear 1.5s ease both;
}

.intro-subtitle {
  color: var(--gold);
  font-size: 11px;
  letter-spacing: 0.45em;
  margin-bottom: 28px;
}

.intro-title {
  font-family: Georgia, serif;
  font-size: clamp(38px, 7vw, 76px);
  font-weight: 400;
  line-height: 1.2;
  letter-spacing: 0.08em;
  color: var(--gold-light);
  text-shadow:
    0 0 20px rgba(216,189,130,0.25),
    0 0 60px rgba(216,189,130,0.12);
}

.intro-title span {
  display: block;
  font-size: 0.48em;
  letter-spacing: 0.28em;
  margin-top: 15px;
}

.intro-description {
  color: var(--text-sub);
  font-family: Georgia, serif;
  font-style: italic;
  font-size: 15px;
  margin-top: 35px;
  letter-spacing: 0.12em;
}

.start-button {
  position: relative;
  margin-top: 55px;
  min-width: 190px;
  padding: 17px 40px;
  color: var(--gold-light);
  background: rgba(216,189,130,0.06);
  border: 1px solid var(--gold-dark);
  border-radius: 3px;
  letter-spacing: 0.4em;
  font-size: 13px;
  transition: var(--transition);
  overflow: hidden;
}

.start-button:hover {
  background: rgba(216,189,130,0.18);
  box-shadow:
    0 0 20px rgba(216,189,130,0.2),
    0 0 50px rgba(216,189,130,0.1);
  transform: translateY(-3px);
}

.start-button:active {
  transform: scale(0.97);
}

.intro-footer {
  margin-top: 65px;
  font-size: 10px;
  color: var(--text-muted);
  letter-spacing: 0.25em;
}

.intro-sparkles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 3;
}

.sparkle {
  position: absolute;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #fff4cf;
  box-shadow:
    0 0 8px 3px rgba(255,230,170,0.65),
    0 0 20px 7px rgba(216,189,130,0.25);
  animation: sparkleFloat 3s ease-in-out forwards;
}

@keyframes sparkleFloat {
  0% {
    opacity: 0;
    transform: translateY(35px) scale(0);
  }
  30% {
    opacity: 1;
    transform: translateY(0) scale(1.3);
  }
  100% {
    opacity: 0;
    transform: translateY(-100px) scale(0.2);
  }
}

@keyframes introAppear {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}


/* =========================================
   MAIN APPLICATION
========================================= */

.main-app {
  width: 100%;
  max-width: 1800px;
  margin: auto;
  padding: 25px 32px 20px;
  animation: mainAppear 1s ease both;
}

@keyframes mainAppear {
  from {
    opacity: 0;
    transform: translateY(15px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}


/* =========================================
   HEADER
========================================= */

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 15px 5px 25px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 28px;
}

.header-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}

.brand-mark {
  font-size: 35px;
  color: var(--gold);
  text-shadow: 0 0 20px rgba(216,189,130,0.4);
}

.header-brand h1 {
  font-family: Georgia, serif;
  font-size: 20px;
  font-weight: 400;
  letter-spacing: 0.16em;
  color: var(--gold-light);
}

.header-brand p {
  font-size: 10px;
  color: var(--text-muted);
  margin-top: 6px;
  letter-spacing: 0.15em;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}

.header-button {
  padding: 10px 15px;
  color: var(--text-sub);
  background: var(--glass);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 11px;
  transition: var(--transition);
}

.header-button:hover {
  color: var(--gold-light);
  border-color: var(--gold);
  background: rgba(216,189,130,0.08);
}


/* =========================================
   WORKSPACE / TWO COLUMN
========================================= */

.workspace {
  display: grid;
  grid-template-columns: minmax(300px, 0.85fr) minmax(0, 1.5fr);
  gap: 24px;
  align-items: start;
}

.left-column,
.library-column,
.output-column,
.right-column {
  min-width: 0;
  background: rgba(25,26,43,0.82);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.left-column {
  padding: 25px;
}

.right-column,
.output-column {
  padding: 25px;
  min-height: 650px;
}


/* =========================================
   SECTION HEADINGS
========================================= */

.section-heading {
  display: flex;
  align-items: center;
  gap: 13px;
}

.section-number {
  font-family: Georgia, serif;
  font-size: 25px;
  color: var(--gold);
  opacity: 0.8;
}

.section-heading h2 {
  font-family: Georgia, serif;
  font-size: 15px;
  font-weight: 400;
  letter-spacing: 0.15em;
  color: var(--gold-light);
}

.section-heading p {
  font-size: 10px;
  color: var(--text-muted);
  margin-top: 5px;
}

.small-heading {
  margin-bottom: 16px;
}

.small-heading .section-number {
  font-size: 21px;
}


/* =========================================
   INPUT SECTIONS
========================================= */

.input-section {
  margin-top: 25px;
}

.input-section label {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 11px;
  color: var(--gold-light);
  letter-spacing: 0.12em;
}

.input-section label small {
  color: var(--text-muted);
  font-size: 10px;
  letter-spacing: 0;
}

.field-number {
  color: var(--gold-dark);
  font-family: Georgia, serif;
}

textarea,
input,
select {
  width: 100%;
  color: var(--text);
  background: rgba(9,10,19,0.65);
  border: 1px solid rgba(216,189,130,0.16);
  border-radius: 7px;
  padding: 12px 14px;
  font-size: 12px;
  transition: var(--transition);
}

textarea {
  resize: vertical;
  line-height: 1.8;
}

textarea::placeholder,
input::placeholder {
  color: #666779;
}

textarea:focus,
input:focus,
select:focus {
  border-color: var(--gold-dark);
  background: rgba(15,16,29,0.95);
}


/* =========================================
   CATEGORY BUTTONS
========================================= */

.category-section {
  margin-top: 35px;
  padding-top: 25px;
  border-top: 1px solid var(--border);
}

.category-button {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 15px 13px;
  margin-top: 8px;
  text-align: left;
  background: transparent;
  color: var(--text);
  border: 1px solid transparent;
  border-radius: 8px;
  transition: var(--transition);
}

.category-button:hover {
  background: rgba(216,189,130,0.05);
  border-color: var(--border);
}

.category-button.active {
  background:
    linear-gradient(
      100deg,
      rgba(216,189,130,0.13),
      rgba(216,189,130,0.025)
    );
  border-color: rgba(216,189,130,0.38);
}

.category-icon {
  width: 32px;
  text-align: center;
  font-size: 21px;
  color: var(--gold);
}

.category-text {
  flex: 1;
  min-width: 0;
}

.category-text strong {
  display: block;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.13em;
}

.category-text small {
  display: block;
  margin-top: 5px;
  font-size: 10px;
  color: var(--text-muted);
}

.category-arrow {
  font-family: Georgia, serif;
  font-size: 25px;
  color: var(--gold-dark);
}


/* =========================================
   SELECTED EFFECTS
========================================= */

.selected-section {
  margin-top: 30px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}

.selected-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.selected-heading h3 {
  font-size: 10px;
  font-weight: 400;
  letter-spacing: 0.15em;
  color: var(--gold);
}

.selected-heading span {
  color: var(--gold-light);
  font-size: 11px;
  padding: 4px 9px;
  border-radius: 20px;
  background: rgba(216,189,130,0.12);
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 15px;
}

.empty-message {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.8;
}

.selected-tag {
  padding: 7px 11px;
  color: var(--gold-light);
  background: rgba(216,189,130,0.1);
  border: 1px solid var(--border);
  border-radius: 5px;
  font-size: 10px;
}


/* =========================================
   LIBRARY HEADER
========================================= */

.library-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}

.library-count {
  color: var(--gold-light);
  white-space: nowrap;
  font-family: Georgia, serif;
  font-size: 22px;
}

.library-count small {
  font-family: sans-serif;
  font-size: 9px;
  color: var(--text-muted);
}

.library-toolbar {
  display: flex;
  gap: 10px;
  margin: 20px 0;
}

.library-toolbar input {
  flex: 1;
}

.library-toolbar button {
  padding: 0 15px;
  color: var(--text-sub);
  background: var(--panel-light);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 10px;
  letter-spacing: 0.1em;
}


/* =========================================
   EFFECT LIBRARY
========================================= */

.effect-library {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.effect-card {
  min-width: 0;
  overflow: hidden;
  background: rgba(255,255,255,0.025);
  border: 1px solid rgba(216,189,130,0.13);
  border-radius: 10px;
  transition: var(--transition);
  cursor: pointer;
}

.effect-card:hover {
  transform: translateY(-4px);
  border-color: rgba(216,189,130,0.55);
  box-shadow: 0 10px 25px rgba(0,0,0,0.25);
}

.effect-card.selected {
  border: 1px solid var(--gold);
  background: rgba(216,189,130,0.08);
  box-shadow: 0 0 18px rgba(216,189,130,0.12);
}

.effect-gif {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background:
    radial-gradient(
      circle,
      #32334b,
      #131421
    );
}

.effect-gif img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.effect-info {
  padding: 13px;
}

.effect-name {
  color: var(--gold-light);
  font-family: Georgia, serif;
  font-size: 14px;
  letter-spacing: 0.06em;
  overflow-wrap: anywhere;
}

.effect-description {
  margin-top: 7px;
  color: var(--text-sub);
  font-size: 10px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.effect-category {
  display: inline-block;
  margin-top: 10px;
  padding: 4px 7px;
  color: var(--gold);
  background: rgba(216,189,130,0.09);
  border-radius: 4px;
  font-size: 9px;
}

.effect-selected-mark {
  margin-top: 10px;
  color: var(--gold-light);
  font-size: 10px;
}

.library-empty {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 350px;
  text-align: center;
  padding: 30px;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 42px;
  color: var(--gold);
  margin-bottom: 20px;
  opacity: 0.7;
}

.library-empty h3 {
  font-family: Georgia, serif;
  font-size: 15px;
  font-weight: 400;
  color: var(--gold-light);
  letter-spacing: 0.15em;
}

.library-empty p {
  max-width: 300px;
  margin-top: 12px;
  font-size: 11px;
  line-height: 1.8;
}


/* =========================================
   PROMPT OUTPUT
========================================= */

.prompt-output {
  margin-top: 25px;
  padding: 25px;
  background: rgba(25,26,43,0.85);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.output-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
}

.generate-button {
  padding: 13px 22px;
  color: #17131a;
  background:
    linear-gradient(
      120deg,
      #b99b64,
      #f2dfb0,
      #b99b64
    );
  border: none;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.13em;
  transition: var(--transition);
}

.generate-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 5px 25px rgba(216,189,130,0.25);
}

.output-body {
  margin-top: 22px;
}

#promptOutput {
  min-height: 150px;
  color: var(--gold-light);
  background: rgba(8,9,17,0.8);
  border-color: rgba(216,189,130,0.2);
  font-family: Georgia, serif;
  font-size: 13px;
}

.output-actions {
  display: flex;
  justify-content: flex-end;
  gap: 9px;
  margin-top: 12px;
}

.output-actions button {
  padding: 9px 16px;
  color: var(--text-sub);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 5px;
  font-size: 10px;
  letter-spacing: 0.12em;
  transition: var(--transition);
}

.output-actions button:hover {
  color: var(--gold-light);
  border-color: var(--gold);
}


/* =========================================
   REGISTER MODAL
========================================= */

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  overflow-y: auto;
  background: rgba(3,4,10,0.82);
  backdrop-filter: blur(9px);
}

.register-modal {
  width: 100%;
  max-width: 520px;
  max-height: 90vh;
  overflow-y: auto;
  padding: 28px;
  background: #1b1c2e;
  border: 1px solid rgba(216,189,130,0.35);
  border-radius: 13px;
  box-shadow: 0 20px 80px rgba(0,0,0,0.5);
  animation: modalAppear 0.3s ease both;
}

@keyframes modalAppear {
  from {
    opacity: 0;
    transform: translateY(15px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding-bottom: 20px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--border);
}

.modal-header h2 {
  font-family: Georgia, serif;
  font-size: 17px;
  font-weight: 400;
  color: var(--gold-light);
  letter-spacing: 0.12em;
}

.modal-header p {
  margin-top: 7px;
  color: var(--text-muted);
  font-size: 10px;
}

.modal-close {
  width: 32px;
  height: 32px;
  color: var(--text-sub);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 50%;
  font-size: 20px;
  line-height: 1;
}

.form-group {
  margin-top: 18px;
}

.form-group label {
  display: block;
  margin-bottom: 9px;
  color: var(--gold-light);
  font-size: 10px;
  letter-spacing: 0.12em;
}

.form-group input,
.form-group select,
.form-group textarea {
  font-size: 12px;
}

.form-group input[type="file"] {
  padding: 10px;
  font-size: 10px;
}

.form-group select option {
  color: var(--text);
  background: var(--panel);
}

.gif-preview {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 150px;
  margin-top: 12px;
  padding: 10px;
  overflow: hidden;
  color: var(--text-muted);
  background: rgba(9,10,19,0.8);
  border: 1px dashed var(--border);
  border-radius: 8px;
  font-size: 10px;
}

.gif-preview img {
  display: block;
  max-width: 100%;
  max-height: 250px;
  object-fit: contain;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 25px;
}

.modal-actions button {
  padding: 11px 20px;
  border-radius: 5px;
  font-size: 10px;
  letter-spacing: 0.1em;
  transition: var(--transition);
}

#cancelRegisterButton {
  color: var(--text-sub);
  background: transparent;
  border: 1px solid var(--border);
}

#saveEffectButton {
  color: #17131a;
  background: linear-gradient(120deg,#b99b64,#f2dfb0);
  border: none;
  font-weight: 600;
}


/* =========================================
   TOAST
========================================= */

.toast-message {
  position: fixed;
  z-index: 3000;
  bottom: 30px;
  left: 50%;
  transform: translate(-50%,20px);
  padding: 13px 23px;
  color: var(--gold-light);
  background: #24253a;
  border: 1px solid var(--gold-dark);
  border-radius: 30px;
  font-size: 11px;
  opacity: 0;
  pointer-events: none;
  transition: 0.35s ease;
  box-shadow: var(--shadow);
}

.toast-message.show {
  opacity: 1;
  transform: translate(-50%,0);
}


/* =========================================
   FOOTER
========================================= */

.app-footer {
  padding: 28px 10px 10px;
  text-align: center;
  color: var(--text-muted);
  font-size: 10px;
  letter-spacing: 0.12em;
}

.app-footer span {
  color: var(--gold-dark);
  font-family: Georgia, serif;
  font-style: italic;
}


/* =========================================
   TABLET
========================================= */

@media (max-width: 950px) {

  .main-app {
    padding: 20px;
  }

  .workspace {
    grid-template-columns: minmax(260px, 0.8fr) minmax(0, 1.2fr);
    gap: 15px;
  }

  .left-column,
  .right-column {
    padding: 18px;
  }

  .header-brand h1 {
    font-size: 16px;
  }

  .header-actions {
    gap: 6px;
  }

  .header-button {
    padding: 9px 10px;
    font-size: 10px;
  }

}


/* =========================================
   MOBILE
========================================= */

@media (max-width: 680px) {

  .main-app {
    padding: 13px;
  }

  .app-header {
    flex-direction: column;
    align-items: flex-start;
    padding-bottom: 18px;
  }

  .header-brand h1 {
    font-size: 15px;
    letter-spacing: 0.09em;
  }

  .header-brand p {
    font-size: 9px;
  }

  .header-actions {
    width: 100%;
  }

  .header-button {
    flex: 1;
    min-width: 0;
    padding: 10px 6px;
    font-size: 9px;
  }

  .workspace {
    grid-template-columns: 1fr;
    gap: 15px;
  }

  .left-column,
  .right-column {
    padding: 18px;
  }

  .right-column {
    min-height: 400px;
  }

  .effect-library {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .effect-info {
    padding: 10px;
  }

  .effect-name {
    font-size: 12px;
  }

  .effect-description {
    font-size: 9px;
  }

  .library-header {
    align-items: flex-start;
  }

  .library-count {
    font-size: 18px;
  }

  .prompt-output {
    padding: 18px;
  }

  .output-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .generate-button {
    width: 100%;
  }

  .intro-subtitle {
    font-size: 9px;
    letter-spacing: 0.25em;
  }

  .intro-title {
    font-size: clamp(34px, 10vw, 52px);
  }

  .intro-title span {
    letter-spacing: 0.16em;
  }

  .intro-description {
    font-size: 12px;
  }

  .intro-footer {
    margin-top: 50px;
  }

  .register-modal {
    padding: 20px;
  }

}


/* =========================================
   SMALL MOBILE
========================================= */

@media (max-width: 380px) {

  .effect-library {
    grid-template-columns: 1fr;
  }

  .header-brand h1 {
    font-size: 13px;
  }

  .category-text strong {
    font-size: 10px;
  }

  .intro-title {
    font-size: 32px;
  }

}


/* =========================================
   CINEMATIC PROMPT STUDIO
   THREE COLUMN LAYOUT
========================================= */

/* PC：画面全体をブラウザの高さに収める */
@media (min-width: 951px) {

  html,
  body {
    height: 100%;
    overflow: hidden;
  }

  .main-app {
    height: 100vh;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    padding: 14px 24px 8px;
    overflow: hidden;
  }

  /* ヘッダー */
  .app-header {
    flex-shrink: 0;
    margin-bottom: 14px;
    padding: 8px 5px 14px;
  }

  /* 3カラム */
  .workspace {
    display: grid;
    grid-template-columns:
      minmax(240px, 0.85fr)
      minmax(300px, 1.35fr)
      minmax(280px, 1fr);
    gap: 14px;
    flex: 1;
    min-height: 0;
    align-items: stretch;
  }

  /* 各カラム共通 */
  .left-column,
  .library-column,
  .output-column,
  .right-column {
    min-width: 0;
    min-height: 0;
    height: 100%;
    overflow: hidden;
    padding: 18px;
  }

  /* 左：INPUT */
  .left-column {
    overflow-y: auto;
  }

  /* 中央：LIBRARY */
  .library-column {
    display: flex;
    flex-direction: column;
  }

  .library-header {
    flex-shrink: 0;
    padding-bottom: 14px;
  }

  .library-toolbar {
    flex-shrink: 0;
    margin: 14px 0;
  }

  .effect-library {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    align-content: start;
    padding: 2px 5px 8px 2px;
  }

  /* 中央のスクロールバー */
  .effect-library::-webkit-scrollbar {
    width: 5px;
  }

  .effect-library::-webkit-scrollbar-track {
    background: rgba(255,255,255,0.025);
    border-radius: 10px;
  }

  .effect-library::-webkit-scrollbar-thumb {
    background: rgba(216,189,130,0.35);
    border-radius: 10px;
  }

  .effect-library::-webkit-scrollbar-thumb:hover {
    background: rgba(216,189,130,0.6);
  }

  /* 右：OUTPUT */
  .output-column,
  .right-column {
    display: flex;
    flex-direction: column;
  }

  .prompt-output {
    margin-top: 0;
    padding: 18px;
  }

  #promptOutput {
    min-height: 220px;
    max-height: 45vh;
  }

  /* フッター */
  .app-footer {
    flex-shrink: 0;
    padding: 10px 5px 2px;
  }
}


/* =========================================
   PLACEHOLDER COLOR
========================================= */

textarea::placeholder,
input::placeholder {
  color: #A6AFBF;
  opacity: 1;
}


/* =========================================
   TABLET
========================================= */

@media (max-width: 950px) {

  html,
  body {
    height: auto;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .main-app {
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .workspace {
    grid-template-columns: 1fr;
    gap: 15px;
  }

  .left-column,
  .library-column,
  .output-column,
  .right-column {
    height: auto;
    min-height: 0;
    overflow: visible;
  }

  .library-column {
    display: block;
  }

  .effect-library {
    overflow: visible;
  }

  .output-column,
  .right-column {
    display: block;
  }

  #promptOutput {
    max-height: none;
  }
}


/* =========================================
   MOBILE
========================================= */

@media (max-width: 680px) {

  .main-app {
    padding: 13px;
  }

  .workspace {
    grid-template-columns: 1fr;
  }

  .left-column,
  .library-column,
  .output-column,
  .right-column {
    padding: 18px;
  }

  .effect-library {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

}
  /* 左カラムのスクロールバー（中央と同じ配色） */
  .left-column::-webkit-scrollbar {
    width: 5px;
  }

  .left-column::-webkit-scrollbar-track {
    background: rgba(255,255,255,0.025);
    border-radius: 10px;
  }

  .left-column::-webkit-scrollbar-thumb {
    background: rgba(216,189,130,0.35);
    border-radius: 10px;
  }

  .left-column::-webkit-scrollbar-thumb:hover {
    background: rgba(216,189,130,0.6);
  }
