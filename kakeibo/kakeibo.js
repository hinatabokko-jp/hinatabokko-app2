const ACCOUNTS = {
            account1: {
                id: 'account1', name: '食費レシート入力', storageKey: 'smart_kakeibo_data_account1',
                color: '#107C41', colorClass: 'emerald', tailwindBg: 'bg-emerald-600', tailwindText: 'text-emerald-400',
                defaultType: '支出', defaultCategory: '食費', defaultStore: 'マツモト',
                categoryLabel: '分類', storeHeaderLabel: '店名',
                categoryPresets: ['食費', '雑費', '灯油', '日用品'],
                storePresets: ['マツモト', 'フレッシュバザール', 'CAINZ', 'Enejet', 'ドラッグユタカ'],
                hasAutoFilter: false, hasCustomSubFields: false, hasPaymentDate: false, hideCategoryField: false, customTypeOptions: null
            },
            okozukai: {
                id: 'okozukai', name: 'おこづかい帳', storageKey: 'smart_kakeibo_data_okozukai',
                color: '#65A30D', colorClass: 'lime', tailwindBg: 'bg-lime-600', tailwindText: 'text-lime-400',
                defaultType: '支出', defaultCategory: '食費', defaultStore: 'セブンイレブン',
                categoryLabel: '分類', storeHeaderLabel: '店名',
                categoryPresets: ['食費', '雑費', '灯油', '日用品'],
                storePresets: ['セブンイレブン', 'CAINZ', 'Enejet', 'ドラッグユタカ'],
                hasAutoFilter: false, hasCustomSubFields: false, hasPaymentDate: false, hideCategoryField: false, customTypeOptions: null
            },
            tatekae: {
                id: 'tatekae', name: 'たてかえた分', storageKey: 'smart_kakeibo_data_tatekae',
                color: '#0D9488', colorClass: 'teal', tailwindBg: 'bg-teal-600', tailwindText: 'text-teal-400',
                defaultType: '私がたてかえた分', defaultCategory: '', defaultStore: 'マツモト',
                categoryLabel: '分類', storeHeaderLabel: '店名',
                categoryPresets: [], storePresets: ['マツモト', 'フレッシュバザール', 'CAINZ', 'Enejet', 'ドラッグユタカ'],
                hasAutoFilter: false, hasCustomSubFields: false, hasPaymentDate: false, hideCategoryField: true,
                customTypeOptions: ['私がたてかえた分', '食費から自分のものを支払った分']
            },
            account2: {
                id: 'account2', name: 'クレジットカード', storageKey: 'smart_kakeibo_data_account2',
                color: '#2563EB', colorClass: 'blue', tailwindBg: 'bg-blue-600', tailwindText: 'text-blue-400',
                defaultType: '支出', defaultCategory: 'SAISONカード', defaultStore: 'マツモト',
                categoryLabel: 'クレジットカード', storeHeaderLabel: '店名',
                categoryPresets: ['SAISONカード', 'PayPayカード', 'SEVENカード'],
                storePresets: ['マツモト', 'フレッシュバザール', 'CAINZ', 'Enejet', 'Amazon', 'Dr.Ci:Labo', 'HABA', 'ドラッグユタカ'],
                hasAutoFilter: true, hasCustomSubFields: false, hasPaymentDate: true, hideCategoryField: false, customTypeOptions: null
            },
            account3: {
                id: 'account3', name: 'ひなた予算使途報告', storageKey: 'smart_kakeibo_data_account3',
                color: '#D97706', colorClass: 'amber', tailwindBg: 'bg-amber-600', tailwindText: 'text-amber-400',
                defaultType: '支出', defaultCategory: '', defaultStore: '',
                categoryLabel: '分類', storeHeaderLabel: '内容',
                categoryPresets: [], storePresets: [],
                hasAutoFilter: false, hasCustomSubFields: true, hasPaymentDate: false, hideCategoryField: true, customTypeOptions: null
            }
        };
        window.ACCOUNTS = ACCOUNTS;

        let currentAccountKey = 'account1';
        let accountData = {
            account1: { entries: [], customStores: [] },
            okozukai: { entries: [], customStores: [] },
            tatekae: { entries: [], customStores: [] },
            account2: { entries: [], customStores: [] },
            account3: { entries: [], customStores: [] }
        };

        let selectedMonth = '';
        let activeSheet = 'sheet1';
        let pendingModalAction = null;
        let selectedRowIds = new Set();
        let currentFilterValue = '';
        let isPreviewFullscreen = false;

        const entryForm = document.getElementById('entryForm');
        const editEntryIdInput = document.getElementById('editEntryId');
        const entryTypeInput = document.getElementById('entryType');
        const defaultTypeButtons = document.getElementById('defaultTypeButtons');
        const tatekaeTypeButtons = document.getElementById('tatekaeTypeButtons');
        const tatekaeTypeMineBtn = document.getElementById('tatekaeTypeMineBtn');
        const tatekaeTypeFoodBtn = document.getElementById('tatekaeTypeFoodBtn');
        const typeExpenseBtn = document.getElementById('typeExpenseBtn');
        const typeIncomeBtn = document.getElementById('typeIncomeBtn');
        const categoryFieldWrapper = document.getElementById('categoryFieldWrapper');
        const entryCategoryInput = document.getElementById('entryCategory');
        const categoryLabelText = document.getElementById('categoryLabelText');
        const storeLabelText = document.getElementById('storeLabelText');
        const categoryPresetsContainer = document.getElementById('categoryPresetsContainer');
        const storePresetsContainer = document.getElementById('storePresetsContainer');
        const extraFieldsContainer = document.getElementById('extraFieldsContainer');

        const entryYearInput = document.getElementById('entryYear');
        const entryMonthDayInput = document.getElementById('entryMonthDay');
        const entryYearRecognition = document.getElementById('entryYearRecognition');
        const entryMonthDayRecognition = document.getElementById('entryMonthDayRecognition');
        const entryAmountInput = document.getElementById('entryAmount');
        const clearAmountBtn = document.getElementById('clearAmountBtn');
        const entryMemoInput = document.getElementById('entryMemo');
        const memoLabelText = document.getElementById('memoLabelText');
        const clearMemoBtn = document.getElementById('clearMemoBtn');
        const memoPrefixYen = document.getElementById('memoPrefixYen');
        const submitBtn = document.getElementById('submitBtn');
        const submitBtnText = document.getElementById('submitBtnText');
        const formTitle = document.getElementById('formTitle');
        const cancelEditBtn = document.getElementById('cancelEditBtn');

        const monthFilterInput = document.getElementById('monthFilter');
        const showAllMonthsBtn = document.getElementById('showAllMonthsBtn');
        const totalIncomeDisplay = document.getElementById('totalIncomeDisplay');
        const totalExpenseDisplay = document.getElementById('totalExpenseDisplay');
        const balanceDisplay = document.getElementById('balanceDisplay');
        const periodLabels = document.querySelectorAll('.period-label');

        const excelPreviewSlot = document.getElementById('excelPreviewSlot');
        const excelPreviewCard = document.getElementById('excelPreviewCard');
        const previewFullscreenModal = document.getElementById('previewFullscreenModal');
        const previewFullscreenInner = document.getElementById('previewFullscreenInner');
        const toggleFullscreenPreviewBtn = document.getElementById('toggleFullscreenPreviewBtn');
        const fullscreenBtnLabel = document.getElementById('fullscreenBtnLabel');

        const excelFileNamePreview = document.getElementById('excelFileNamePreview');
        const activeCellRef = document.getElementById('activeCellRef');
        const formulaBarText = document.getElementById('formulaBarText');
        const sheet1Container = document.getElementById('sheet1Container');
        const sheet2Container = document.getElementById('sheet2Container');
        const excelSheet1Body = document.getElementById('excelSheet1Body');
        const excelSheet1Foot = document.getElementById('excelSheet1Foot');
        const excelSheet2Body = document.getElementById('excelSheet2Body');
        const excelFooterBar = document.getElementById('excelFooterBar');
        const tabSheet1Btn = document.getElementById('tabSheet1Btn');
        const tabSheet2Btn = document.getElementById('tabSheet2Btn');
        const sheetStatusInfo = document.getElementById('sheetStatusInfo');

        const exportExcelBtn = document.getElementById('exportExcelBtn');
        const exportCsvBtn = document.getElementById('exportCsvBtn');
        const loadSampleBtn = document.getElementById('loadSampleBtn');
        const clearAllBtn = document.getElementById('clearAllBtn');

        const confirmModal = document.getElementById('confirmModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalMessage = document.getElementById('modalMessage');
        const modalCancelBtn = document.getElementById('modalCancelBtn');
        const modalCancelBtn2 = document.getElementById('modalCancelBtn2');
        const modalConfirmBtn = document.getElementById('modalConfirmBtn');

        const headerLogoBg = document.getElementById('headerLogoBg');
        const accountBadge = document.getElementById('accountBadge');
        const excelHeaderBar = document.getElementById('excelHeaderBar');
        const formTitleIndicator = document.getElementById('formTitleIndicator');
        const activeAccountNameLabel = document.getElementById('activeAccountNameLabel');
        const summaryIncomeDot = document.getElementById('summaryIncomeDot');

        const autoFilterWrapper = document.getElementById('autoFilterWrapper');
        const autoFilterSelect = document.getElementById('autoFilterSelect');
        const bulkActionBar = document.getElementById('bulkActionBar');
        const selectedCountBadge = document.getElementById('selectedCountBadge');
        const selectedSumBadge = document.getElementById('selectedSumBadge');
        const bulkPaymentDateWrapper = document.getElementById('bulkPaymentDateWrapper');
        const bulkPaymentDateInput = document.getElementById('bulkPaymentDateInput');
        const bulkApplyPaymentDateBtn = document.getElementById('bulkApplyPaymentDateBtn');
        const bulkDeleteBtn = document.getElementById('bulkDeleteBtn');
        const selectAllCheckbox = document.getElementById('selectAllCheckbox');

        const thColHeaderCat = document.getElementById('thColHeaderCat');
        const thColHeaderStore = document.getElementById('thColHeaderStore');
        const thColHeaderSubStore = document.getElementById('thColHeaderSubStore');
        const thColHeaderPaymentDate = document.getElementById('thColHeaderPaymentDate');
        const thColHeaderMemo = document.getElementById('thColHeaderMemo');
        const thTableCat = document.getElementById('thTableCat');
        const thTableStore = document.getElementById('thTableStore');
        const thTableInc = document.getElementById('thTableInc');
        const thTableExp = document.getElementById('thTableExp');
        const thTableSubStore = document.getElementById('thTableSubStore');
        const thTablePaymentDate = document.getElementById('thTablePaymentDate');
        const thTableMemo = document.getElementById('thTableMemo');

        function normalizeTatekaeType(type) {
            return type === '食費から自分のものを買った分' ? '食費から自分のものを支払った分' : type;
        }
        function isTatekaeMineType(type) {
            return normalizeTatekaeType(type) === '私がたてかえた分';
        }
        function isTatekaeFoodPayType(type) {
            return normalizeTatekaeType(type) === '食費から自分のものを支払った分';
        }

        function setPreviewFullscreen(fullscreen) {
            isPreviewFullscreen = fullscreen;
            if (isPreviewFullscreen) {
                previewFullscreenInner.appendChild(excelPreviewCard);
                excelPreviewCard.className = 'w-full h-full flex flex-col rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-white text-zinc-900';
                sheet1Container.classList.add('flex-1');
                sheet2Container.classList.add('flex-1');
                previewFullscreenModal.classList.remove('hidden');
                previewFullscreenModal.classList.add('is-fullscreen');
                fullscreenBtnLabel.textContent = '閉じる';
            } else {
                excelPreviewSlot.appendChild(excelPreviewCard);
                excelPreviewCard.className = 'rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-white text-zinc-900';
                sheet1Container.classList.remove('flex-1');
                sheet2Container.classList.remove('flex-1');
                previewFullscreenModal.classList.add('hidden');
                previewFullscreenModal.classList.remove('is-fullscreen');
                fullscreenBtnLabel.textContent = '全画面表示';
            }
            requestAnimationFrame(adjustExcelPreviewHeight);
        }

        function adjustExcelPreviewHeight() {
            const targetContainer = activeSheet === 'sheet1' ? sheet1Container : sheet2Container;
            if (!targetContainer) return;
            const footerHeight = excelFooterBar ? excelFooterBar.offsetHeight : 32;
            if (isPreviewFullscreen) {
                const modalRect = previewFullscreenInner.getBoundingClientRect();
                const containerRect = targetContainer.getBoundingClientRect();
                const availableHeight = Math.max(240, Math.floor(modalRect.bottom - containerRect.top - footerHeight - 4));
                sheet1Container.style.height = sheet2Container.style.height = `${availableHeight}px`;
                return;
            }
            const rect = targetContainer.getBoundingClientRect();
            const availableHeight = Math.max(220, Math.floor(window.innerHeight - rect.top - footerHeight - 16));
            sheet1Container.style.height = sheet2Container.style.height = `${availableHeight}px`;
        }
        window.adjustExcelPreviewHeight = adjustExcelPreviewHeight;

        function getTimestampString() {
            const now = new Date();
            const pad = (n) => String(n).padStart(2, '0');
            return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}`;
        }

        function attachHiraganaFocusHandler(el) {
            if (!el || el.dataset.hiraganaBound === 'true') return;
            el.dataset.hiraganaBound = 'true';
            el.setAttribute('lang', 'ja');
            el.setAttribute('inputmode', 'text');
            el.classList.add('ime-hiragana');
        }

        function updateBulkActionBar(filteredEntries) {
            const list = Array.isArray(filteredEntries) ? filteredEntries : getSortedFilteredEntries();
            const selectedVisible = list.filter(item => selectedRowIds.has(item.id));
            const count = selectedVisible.length;
            const acc = ACCOUNTS[currentAccountKey];

            if (selectAllCheckbox) {
                selectAllCheckbox.checked = list.length > 0 && count === list.length;
                selectAllCheckbox.indeterminate = count > 0 && count < list.length;
            }

            if (bulkPaymentDateWrapper) {
                bulkPaymentDateWrapper.classList.toggle('hidden', !acc.hasPaymentDate);
                bulkPaymentDateWrapper.classList.toggle('flex', acc.hasPaymentDate);
                if (!acc.hasPaymentDate && bulkPaymentDateInput) bulkPaymentDateInput.value = '';
            }

            if (count > 0) {
                let sum = 0;
                selectedVisible.forEach(item => {
                    const amt = Number(item.amount) || 0;
                    sum += (currentAccountKey === 'tatekae' && isTatekaeFoodPayType(item.type)) ? -amt : amt;
                });
                selectedCountBadge.textContent = String(count);
                selectedSumBadge.textContent = (sum < 0 ? '-' : '') + formatJPY(Math.abs(sum));
                bulkActionBar.classList.remove('hidden');
                bulkActionBar.classList.add('flex');
            } else {
                bulkActionBar.classList.add('hidden');
                bulkActionBar.classList.remove('flex');
                if (bulkPaymentDateInput) bulkPaymentDateInput.value = '';
            }
        }

        window.applyRemoteAccountData = function(key, remoteData) {
            if (!ACCOUNTS[key]) return;
            const normalizedEntries = remoteData.entries.map(entry => {
                const nextEntry = { ...entry, paymentDate: entry.paymentDate || '' };
                if (key === 'tatekae' && nextEntry.type) nextEntry.type = normalizeTatekaeType(nextEntry.type);
                return nextEntry;
            });
            accountData[key] = { entries: normalizedEntries, customStores: remoteData.customStores || [] };
            try { localStorage.setItem(ACCOUNTS[key].storageKey, JSON.stringify(accountData[key])); } catch (_) {}
            if (key === currentAccountKey) renderAll();
        };

        function initApp() {
            Object.keys(ACCOUNTS).forEach(key => {
                try {
                    const saved = JSON.parse(localStorage.getItem(ACCOUNTS[key].storageKey) || 'null');
                    if (saved && Array.isArray(saved.entries)) {
                        accountData[key].entries = saved.entries.map(entry => {
                            const nextEntry = { ...entry, paymentDate: entry.paymentDate || '' };
                            if (key === 'tatekae' && nextEntry.type) nextEntry.type = normalizeTatekaeType(nextEntry.type);
                            return nextEntry;
                        });
                        accountData[key].customStores = Array.isArray(saved.customStores) ? saved.customStores : [];
                    }
                } catch (e) {
                    console.warn('ローカルデータ読み込みエラー', e);
                }
            });

            attachHiraganaFocusHandler(document.getElementById('entryStore'));
            attachHiraganaFocusHandler(entryMemoInput);
            setDateInputs(getTodayString());
            applyAccountTheme(currentAccountKey);
            selectedMonth = '';
            monthFilterInput.value = '';
            setEntryType(ACCOUNTS[currentAccountKey].defaultType);
            renderAll();
            window.addEventListener('resize', adjustExcelPreviewHeight);
        }
        window.initKakeiboApp = initApp;

        function switchAccount(accountKey) {
            if (!ACCOUNTS[accountKey]) return;
            currentAccountKey = accountKey;
            selectedRowIds.clear();
            currentFilterValue = '';
            autoFilterSelect.value = '';
            applyAccountTheme(accountKey);
            resetForm();
            renderAll();
            requestAnimationFrame(adjustExcelPreviewHeight);
        }

        function applyAccountTheme(key) {
            const acc = ACCOUNTS[key];
            accountBadge.textContent = acc.name;
            accountBadge.className = `text-xs font-normal ml-1 ${acc.tailwindText}`;
            activeAccountNameLabel.textContent = acc.name;

            document.querySelectorAll('.main-tab-btn').forEach(btn => {
                const isTarget = btn.dataset.account === key;
                btn.className = isTarget
                    ? `main-tab-btn px-4 py-1.5 text-xs sm:text-sm font-bold rounded-xl ${acc.tailwindBg} text-white shadow-md transition whitespace-nowrap cursor-pointer flex items-center gap-2`
                    : 'main-tab-btn px-4 py-1.5 text-xs sm:text-sm font-medium rounded-xl bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white transition whitespace-nowrap cursor-pointer flex items-center gap-2';
            });

            headerLogoBg.className = `w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-colors ${acc.tailwindBg}`;
            excelHeaderBar.style.backgroundColor = acc.color;
            formTitleIndicator.className = `w-1.5 h-5 rounded-full ${acc.tailwindBg}`;
            summaryIncomeDot.className = `w-2 h-2 rounded-full ${acc.tailwindText.replace('text-', 'bg-')}`;
            submitBtn.className = `w-full py-3 px-4 rounded-xl text-white font-semibold text-sm shadow-lg transition cursor-pointer flex items-center justify-center gap-2 ${acc.tailwindBg} hover:opacity-90`;
            document.querySelectorAll('.excel-table-header').forEach(th => { th.style.backgroundColor = acc.color; });
            tabSheet1Btn.style.color = tabSheet1Btn.style.borderColor = acc.color;

            if (acc.customTypeOptions) {
                defaultTypeButtons.classList.add('hidden'); defaultTypeButtons.classList.remove('grid');
                tatekaeTypeButtons.classList.remove('hidden'); tatekaeTypeButtons.classList.add('grid');
            } else {
                tatekaeTypeButtons.classList.add('hidden'); tatekaeTypeButtons.classList.remove('grid');
                defaultTypeButtons.classList.remove('hidden'); defaultTypeButtons.classList.add('grid');
            }

            autoFilterWrapper.classList.toggle('hidden', !acc.hasAutoFilter);
            autoFilterWrapper.classList.toggle('flex', acc.hasAutoFilter);

            if (acc.hideCategoryField) {
                categoryFieldWrapper.classList.add('hidden');
                entryCategoryInput.required = false;
                entryCategoryInput.value = '';
                thColHeaderCat.classList.add('hidden');
                thTableCat.classList.add('hidden');
            } else {
                categoryFieldWrapper.classList.remove('hidden');
                entryCategoryInput.required = true;
                categoryLabelText.textContent = acc.categoryLabel;
                entryCategoryInput.value = acc.defaultCategory;
                thColHeaderCat.classList.remove('hidden');
                thTableCat.classList.remove('hidden');
                thTableCat.textContent = acc.categoryLabel;
            }

            storeLabelText.textContent = acc.storeHeaderLabel;
            thTableStore.textContent = acc.storeHeaderLabel;
            thColHeaderStore.textContent = acc.storeHeaderLabel === '内容' ? 'D (内容)' : 'D';
            thTableInc.textContent = key === 'tatekae' ? '私がたてかえた分' : '収入 (円)';
            thTableExp.textContent = key === 'tatekae' ? '食費から自分のものを支払った分' : '支出 (円)';

            const currentStoreNode = document.getElementById('entryStore');
            if (acc.hasCustomSubFields) {
                storePresetsContainer.classList.add('hidden');
                storePresetsContainer.innerHTML = '';
                if (!currentStoreNode || currentStoreNode.tagName.toLowerCase() !== 'textarea') {
                    const textarea = document.createElement('textarea');
                    textarea.id = 'entryStore';
                    textarea.required = true;
                    textarea.className = 'ime-hiragana w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500 transition';
                    textarea.style.minHeight = '5.5rem';
                    textarea.style.resize = 'vertical';
                    textarea.placeholder = '例: 〇〇購入費など詳細な内容を長めに記入';
                    currentStoreNode?.replaceWith(textarea);
                    attachHiraganaFocusHandler(textarea);
                }
            } else {
                storePresetsContainer.classList.remove('hidden');
                if (!currentStoreNode || currentStoreNode.tagName.toLowerCase() !== 'input') {
                    const input = document.createElement('input');
                    input.type = 'text';
                    input.id = 'entryStore';
                    input.autocomplete = 'off';
                    input.required = true;
                    input.className = 'ime-hiragana w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition';
                    input.placeholder = '例: マツモト';
                    currentStoreNode?.replaceWith(input);
                    attachHiraganaFocusHandler(input);
                }
            }
            const currentStoreEl = document.getElementById('entryStore');
            attachHiraganaFocusHandler(currentStoreEl);

            if (acc.hasCustomSubFields) {
                memoLabelText.textContent = '私のクレカで立て替えた額 (円)';
                clearMemoBtn.classList.remove('hidden');
                memoPrefixYen.classList.remove('hidden');
                entryMemoInput.className = 'w-full pl-8 pr-4 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-lg font-bold text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500 transition';
                entryMemoInput.placeholder = '0';
                entryMemoInput.setAttribute('inputmode', 'numeric');
                entryMemoInput.setAttribute('pattern', '[0-9]*');
                entryMemoInput.removeAttribute('lang');
                entryMemoInput.classList.remove('ime-hiragana');
            } else {
                memoLabelText.textContent = 'メモ・内容';
                clearMemoBtn.classList.add('hidden');
                memoPrefixYen.classList.add('hidden');
                entryMemoInput.className = 'ime-hiragana w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition';
                entryMemoInput.placeholder = '例: 食材まとめ買い';
                entryMemoInput.setAttribute('inputmode', 'text');
                entryMemoInput.removeAttribute('pattern');
                entryMemoInput.setAttribute('lang', 'ja');
            }

            if (key === 'account2') {
                storePresetsContainer.innerHTML = ['マツモト', 'フレッシュバザール', 'CAINZ', 'Enejet', 'Amazon', 'Dr.Ci:Labo', 'HABA', 'ドラッグユタカ']
                    .map(st => `<button type="button" data-store="${st}" class="store-preset-btn text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 transition">${st}</button>`).join('');
            } else if (!acc.hasCustomSubFields) {
                storePresetsContainer.innerHTML = acc.storePresets
                    .map(st => `<button type="button" data-store="${st}" class="store-preset-btn text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 transition">${st}</button>`).join('');
            }

            if (acc.hasCustomSubFields) {
                thTableSubStore.textContent = '食費から立替';
                thColHeaderSubStore.textContent = 'H';
                thColHeaderSubStore.style.width = '76px';
                thColHeaderPaymentDate.classList.add('hidden');
                thTablePaymentDate.classList.add('hidden');
                thTableMemo.textContent = '私がたてかえた分';
                thTableMemo.className = 'excel-table-header py-1.5 px-1.5 text-right';
                thTableMemo.style.backgroundColor = acc.color;
                thColHeaderMemo.textContent = 'I';
                thColHeaderMemo.style.width = '92px';
                extraFieldsContainer.innerHTML = `
                    <div>
                        <div class="flex items-center justify-between mb-1.5">
                            <label for="entrySubAmount" class="text-xs font-medium text-zinc-400">食費から立て替えた額 (円)</label>
                            <button type="button" id="clearSubAmountBtn" class="text-[11px] text-zinc-500 hover:text-zinc-300 transition cursor-pointer">クリア</button>
                        </div>
                        <div class="relative">
                            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 font-semibold">¥</span>
                            <input type="text" id="entrySubAmount" inputmode="numeric" pattern="[0-9]*" placeholder="0" class="w-full pl-8 pr-4 py-2.5 rounded-xl bg-zinc-900/90 border border-white/10 text-lg font-bold text-white placeholder-zinc-600 focus:outline-none focus:border-amber-500 transition">
                        </div>
                    </div>
                `;
                document.getElementById('clearSubAmountBtn')?.addEventListener('click', () => {
                    const sub = document.getElementById('entrySubAmount');
                    if (sub) { sub.value = ''; sub.focus(); }
                });
            } else {
                thTableSubStore.textContent = 'メモ';
                thColHeaderSubStore.textContent = 'G';
                thColHeaderSubStore.style.width = '96px';
                if (acc.hasPaymentDate) {
                    thColHeaderPaymentDate.classList.remove('hidden');
                    thColHeaderPaymentDate.textContent = 'H';
                    thColHeaderPaymentDate.style.width = '76px';
                    thTablePaymentDate.classList.remove('hidden');
                    thTablePaymentDate.textContent = '引落予定日';
                } else {
                    thColHeaderPaymentDate.classList.add('hidden');
                    thTablePaymentDate.classList.add('hidden');
                }
                thTableMemo.textContent = '編集/削除';
                thTableMemo.className = 'excel-table-header py-1.5 px-1 text-center';
                thTableMemo.style.backgroundColor = acc.color;
                thColHeaderMemo.textContent = '操作';
                thColHeaderMemo.style.width = '74px';
                extraFieldsContainer.innerHTML = '';
            }

            categoryPresetsContainer.innerHTML = acc.categoryPresets
                .map(cat => `<button type="button" data-category="${cat}" class="category-preset-btn text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-white/10 transition">${cat}</button>`).join('');

            if (!acc.hasCustomSubFields && currentStoreEl) currentStoreEl.value = acc.defaultStore;
            bindPresetEvents();
        }

        function bindPresetEvents() {
            document.querySelectorAll('.category-preset-btn').forEach(button => {
                button.addEventListener('click', () => { entryCategoryInput.value = button.dataset.category; });
            });
            document.querySelectorAll('.store-preset-btn').forEach(button => {
                button.addEventListener('click', () => {
                    const stInput = document.getElementById('entryStore');
                    if (stInput) stInput.value = button.dataset.store;
                    entryAmountInput.focus();
                    entryAmountInput.select();
                });
            });
        }

        function getTodayString() {
            const now = new Date();
            return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        }

        function setDateInputs(dateString) {
            const parts = String(dateString || getTodayString()).split('-');
            entryYearInput.value = parts[0] || String(new Date().getFullYear());
            entryMonthDayInput.value = parts.length === 3 ? `${parts[1]}${parts[2]}` : '';
            updateDateRecognition();
        }

        function updateDateRecognition() {
            const year = entryYearInput.value.trim();
            const monthDay = entryMonthDayInput.value.trim();
            entryYearRecognition.textContent = /^\d{4}$/.test(year) ? `認識：${year}年` : `認識：${year.length ? '入力途中' : '----'}`;
            if (!/^\d{4}$/.test(monthDay)) {
                entryMonthDayRecognition.textContent = `認識：${monthDay.length ? '入力途中' : '----'}`;
                return;
            }
            const month = Number(monthDay.slice(0, 2));
            const day = Number(monthDay.slice(2, 4));
            const date = new Date(Number(year || 2026), month - 1, day);
            if (month < 1 || month > 12 || day < 1 || date.getMonth() !== month - 1 || date.getDate() !== day) {
                entryMonthDayRecognition.textContent = '日付として不正';
                return;
            }
            entryMonthDayRecognition.textContent = `認識：${String(month).padStart(2, '0')}月${String(day).padStart(2, '0')}日`;
        }

        function getDateFromInputs() {
            const year = entryYearInput.value.trim();
            const monthDay = entryMonthDayInput.value.trim();
            if (!/^\d{4}$/.test(year) || !/^\d{4}$/.test(monthDay)) return '';
            const month = Number(monthDay.slice(0, 2));
            const day = Number(monthDay.slice(2, 4));
            const date = new Date(Number(year), month - 1, day);
            if (month < 1 || month > 12 || day < 1 || date.getFullYear() !== Number(year) || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }

        function formatJPY(amount) { return '¥' + Number(amount).toLocaleString('ja-JP'); }
        function formatNumber(amount) { return Number(amount).toLocaleString('ja-JP'); }
        function escapeHtml(str) {
            if (str === null || str === undefined) return '';
            return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        }

        function showToast(message, type = 'success') {
            const container = document.getElementById('toastContainer');
            const toast = document.createElement('div');
            const bgClass = type === 'error' ? 'bg-rose-600/95 border-rose-400/30 text-white' : 'bg-zinc-800/95 border-white/15 text-white';
            toast.className = `toast-enter px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md text-xs sm:text-sm font-medium flex items-center gap-2 ${bgClass}`;
            toast.innerHTML = `<span class="w-2 h-2 rounded-full ${type === 'error' ? 'bg-white' : 'bg-emerald-400'}"></span><span>${escapeHtml(message)}</span>`;
            container.appendChild(toast);
            setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 220); }, 2600);
        }

        function openConfirmModal(title, message, onConfirm) {
            modalTitle.textContent = title;
            modalMessage.textContent = message;
            pendingModalAction = onConfirm;
            confirmModal.style.display = 'flex';
        }
        function closeConfirmModal() {
            confirmModal.style.display = 'none';
            pendingModalAction = null;
        }

        function persistLocalData() {
            const acc = ACCOUNTS[currentAccountKey];
            const payload = accountData[currentAccountKey];
            try { localStorage.setItem(acc.storageKey, JSON.stringify(payload)); } catch (_) {}
            window.syncAccountToFirebase?.(currentAccountKey, payload);
        }

        function saveEntryLocally(entryData) {
            const currentEntries = accountData[currentAccountKey].entries;
            const normalizedEntry = currentAccountKey === 'tatekae' && entryData.type
                ? { ...entryData, type: normalizeTatekaeType(entryData.type) }
                : entryData;

            if (normalizedEntry.id) {
                const index = currentEntries.findIndex(item => item.id === normalizedEntry.id);
                if (index !== -1) currentEntries[index] = { ...currentEntries[index], ...normalizedEntry };
            } else {
                currentEntries.push({
                    ...normalizedEntry,
                    paymentDate: currentAccountKey === 'account2' ? (normalizedEntry.paymentDate || '') : '',
                    id: `entry_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                    createdAt: Date.now()
                });
            }
            persistLocalData();
            renderAll();
        }

        function removeEntryLocally(id) {
            accountData[currentAccountKey].entries = accountData[currentAccountKey].entries.filter(item => item.id !== id);
            selectedRowIds.delete(id);
            persistLocalData();
            renderAll();
        }

        function setEntryType(type) {
            const acc = ACCOUNTS[currentAccountKey];
            const resolvedType = normalizeTatekaeType(type || acc.defaultType);
            entryTypeInput.value = resolvedType;
            if (acc.customTypeOptions) {
                const isMine = isTatekaeMineType(resolvedType);
                tatekaeTypeMineBtn.className = isMine
                    ? 'py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center justify-center text-center bg-teal-500/20 text-teal-300 border border-teal-500/30 shadow-sm cursor-pointer'
                    : 'py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center justify-center text-center text-zinc-400 hover:text-zinc-200 cursor-pointer';
                tatekaeTypeFoodBtn.className = !isMine
                    ? 'py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center justify-center text-center bg-teal-500/20 text-teal-300 border border-teal-500/30 shadow-sm cursor-pointer'
                    : 'py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center justify-center text-center text-zinc-400 hover:text-zinc-200 cursor-pointer';
                return;
            }
            if (resolvedType === '支出') {
                typeExpenseBtn.className = 'py-2.5 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-1.5 bg-rose-500/20 text-rose-400 border border-rose-500/30 shadow-sm cursor-pointer';
                typeIncomeBtn.className = 'py-2.5 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-1.5 text-zinc-400 hover:text-zinc-200 cursor-pointer';
            } else {
                typeIncomeBtn.className = `py-2.5 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-1.5 ${acc.tailwindBg}/20 ${acc.tailwindText} border ${acc.tailwindText.replace('text-', 'border-')}/30 shadow-sm cursor-pointer`;
                typeExpenseBtn.className = 'py-2.5 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-1.5 text-zinc-400 hover:text-zinc-200 cursor-pointer';
            }
        }

        function resetForm() {
            editEntryIdInput.value = '';
            const acc = ACCOUNTS[currentAccountKey];
            setEntryType(acc.defaultType);
            setDateInputs(getTodayString());
            if (currentAccountKey !== 'account2') entryCategoryInput.value = acc.defaultCategory;
            const stInput = document.getElementById('entryStore');
            if (stInput) stInput.value = acc.defaultStore;
            entryAmountInput.value = '';
            const subAmt = document.getElementById('entrySubAmount');
            if (subAmt) subAmt.value = '';
            entryMemoInput.value = '';
            formTitle.innerHTML = `<span id="formTitleIndicator" class="w-1.5 h-5 rounded-full ${acc.tailwindBg}"></span>収支の入力`;
            submitBtnText.textContent = 'Excelシートに追加・保存';
            cancelEditBtn.classList.add('hidden');
        }

        window.startEditEntry = function(id) {
            const target = accountData[currentAccountKey].entries.find(item => item.id === id);
            if (!target) return;
            editEntryIdInput.value = target.id;
            setEntryType(target.type);
            setDateInputs(target.date);
            entryCategoryInput.value = target.category || ACCOUNTS[currentAccountKey].defaultCategory;
            const stInput = document.getElementById('entryStore');
            if (stInput) stInput.value = target.store || '';
            entryAmountInput.value = target.amount;
            const subAmt = document.getElementById('entrySubAmount');
            if (subAmt) subAmt.value = target.subAmount || '';
            entryMemoInput.value = target.memo || '';
            formTitle.innerHTML = `<span class="w-1.5 h-5 rounded-full bg-amber-500"></span>明細の編集`;
            submitBtnText.textContent = '変更をExcelに反映する';
            cancelEditBtn.classList.remove('hidden');
        };

        window.confirmDeleteEntry = function(id) {
            const target = accountData[currentAccountKey].entries.find(e => e.id === id);
            if (!target) return;
            openConfirmModal('明細行の削除', `「${target.date} / ${target.store} (${formatJPY(target.amount)})」を削除しますか？`, () => {
                removeEntryLocally(id);
                if (editEntryIdInput.value === id) resetForm();
                showToast('明細を削除しました');
            });
        };

        function getSortedFilteredEntries() {
            return accountData[currentAccountKey].entries
                .filter(item => {
                    if (selectedMonth && !item.date.startsWith(selectedMonth)) return false;
                    if (currentAccountKey === 'account2' && currentFilterValue && item.category !== currentFilterValue) return false;
                    return true;
                })
                .sort((a, b) => a.date !== b.date ? a.date.localeCompare(b.date) : (a.createdAt || 0) - (b.createdAt || 0));
        }

        function buildStoreSummaryData(filteredEntries) {
            let totalIncome = 0, totalExpense = 0;
            const map = {};
            if (currentAccountKey === 'tatekae') {
                let colETotal = 0, colFNegativeTotal = 0;
                filteredEntries.forEach(item => {
                    const amt = Number(item.amount) || 0;
                    const normalizedType = normalizeTatekaeType(item.type);
                    const isMine = isTatekaeMineType(normalizedType);
                    const isFoodPay = isTatekaeFoodPayType(normalizedType);
                    if (isMine) colETotal += amt;
                    else if (isFoodPay) colFNegativeTotal += -amt;
                    const storeName = (item.store || '未指定').trim();
                    const key = `${normalizedType}__${storeName}`;
                    if (!map[key]) map[key] = { type: normalizedType, store: storeName, count: 0, amount: 0, isIncome: isMine };
                    map[key].count += 1;
                    map[key].amount += isFoodPay ? -amt : amt;
                });
                totalIncome = colETotal;
                totalExpense = colFNegativeTotal;
                const rows = Object.values(map).sort((a, b) => a.isIncome !== b.isIncome ? (a.isIncome ? -1 : 1) : Math.abs(b.amount) - Math.abs(a.amount)).map(row => {
                    const baseTotal = row.isIncome ? Math.abs(colETotal) : Math.abs(colFNegativeTotal);
                    return { ...row, ratio: baseTotal > 0 ? ((Math.abs(row.amount) / baseTotal) * 100).toFixed(1) + '%' : '0.0%' };
                });
                return { rows, totalIncome, totalExpense, balance: totalIncome + totalExpense };
            }
            filteredEntries.forEach(item => {
                const amt = Number(item.amount) || 0;
                const isInc = item.type === '収入';
                if (isInc) totalIncome += amt; else totalExpense += amt;
                const storeName = (item.store || '未指定').trim();
                const key = `${item.type}__${storeName}`;
                if (!map[key]) map[key] = { type: item.type, store: storeName, count: 0, amount: 0, isIncome: isInc };
                map[key].count += 1;
                map[key].amount += amt;
            });
            const rows = Object.values(map).sort((a, b) => a.isIncome !== b.isIncome ? (a.isIncome ? -1 : 1) : b.amount - a.amount).map(row => {
                const baseTotal = row.isIncome ? totalIncome : totalExpense;
                return { ...row, ratio: baseTotal > 0 ? ((row.amount / baseTotal) * 100).toFixed(1) + '%' : '0.0%' };
            });
            return { rows, totalIncome, totalExpense, balance: totalIncome - totalExpense };
        }

        window.inspectCell = function(cellRef, formulaValue) {
            activeCellRef.textContent = cellRef;
            formulaBarText.textContent = formulaValue;
        };

        function renderAll() {
            const acc = ACCOUNTS[currentAccountKey];
            const periodText = selectedMonth ? `${selectedMonth.replace('-', '年')}月` : '全期間';
            periodLabels.forEach(el => { el.textContent = periodText; });
            excelFileNamePreview.textContent = `${acc.name}_${selectedMonth || '全期間'}.xlsx`;
            showAllMonthsBtn.className = !selectedMonth
                ? `text-xs px-2.5 py-1 rounded-lg ${acc.tailwindBg} text-white transition whitespace-nowrap cursor-pointer`
                : 'text-xs px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition whitespace-nowrap cursor-pointer';

            const filteredEntries = getSortedFilteredEntries();
            const summary = buildStoreSummaryData(filteredEntries);

            if (currentAccountKey === 'tatekae') {
                totalIncomeDisplay.textContent = (summary.totalIncome < 0 ? '-' : '') + formatJPY(Math.abs(summary.totalIncome));
                totalExpenseDisplay.textContent = (summary.totalExpense < 0 ? '-' : '') + formatJPY(Math.abs(summary.totalExpense));
            } else {
                totalIncomeDisplay.textContent = formatJPY(summary.totalIncome);
                totalExpenseDisplay.textContent = formatJPY(summary.totalExpense);
            }
            balanceDisplay.textContent = (summary.balance < 0 ? '-' : '') + formatJPY(Math.abs(summary.balance));
            balanceDisplay.className = `text-lg sm:text-xl font-bold tracking-tight ${summary.balance > 0 ? acc.tailwindText : summary.balance < 0 ? 'text-rose-400' : 'text-white'}`;

            renderSheet1(filteredEntries, summary);
            renderSheet2(summary);
            updateBulkActionBar(filteredEntries);
            sheetStatusInfo.textContent = `表示件数: ${filteredEntries.length}件 | 収入: ${totalIncomeDisplay.textContent} | 支出: ${totalExpenseDisplay.textContent}`;
        }

        function renderSheet1(filteredEntries, summary) {
            const acc = ACCOUNTS[currentAccountKey];
            const emptyColSpan = acc.hasPaymentDate ? '9' : '8';
            const footRightSpan = acc.hasPaymentDate ? '3' : '2';
            if (filteredEntries.length === 0) {
                excelSheet1Body.innerHTML = `<tr><td class="excel-row-num py-6"></td><td colspan="${emptyColSpan}" class="py-8 px-4 text-center text-gray-400 bg-white">データがありません。右側から入力するか「サンプル読込」を押してください。</td></tr>`;
                excelSheet1Foot.innerHTML = `<tr class="bg-gray-100 font-bold text-gray-800"><td class="excel-row-num"></td><td colspan="${acc.hideCategoryField ? '3' : '4'}" class="py-1.5 px-2 text-right">合計</td><td class="py-1.5 px-1.5 text-right text-emerald-700">0</td><td class="py-1.5 px-1.5 text-right text-rose-700">0</td><td colspan="${footRightSpan}"></td></tr>`;
                return;
            }
            excelSheet1Body.innerHTML = filteredEntries.map((item, idx) => {
                const no = idx + 1, excelRow = idx + 2;
                const normalizedType = normalizeTatekaeType(item.type);
                const isTatekae = currentAccountKey === 'tatekae';
                const isIncome = isTatekae ? isTatekaeMineType(normalizedType) : item.type === '収入';
                const isTatekaeFood = isTatekae && isTatekaeFoodPayType(normalizedType);
                const isEditing = editEntryIdInput.value === item.id;
                const isChecked = selectedRowIds.has(item.id);
                const paymentDateText = acc.hasPaymentDate ? (item.paymentDate || '') : '';
                const subColContent = acc.hasCustomSubFields ? (item.subAmount ? formatNumber(item.subAmount) : '') : escapeHtml((acc.customTypeOptions ? `[${normalizedType}] ` : '') + (item.memo || ''));
                const memoColContent = acc.hasCustomSubFields ? (item.memo ? formatNumber(item.memo) : '') : '';
                const colEValue = isIncome ? Number(item.amount) || 0 : '';
                const colFValue = isTatekae ? (isTatekaeFood ? -(Number(item.amount) || 0) : '') : (!isIncome ? (Number(item.amount) || 0) : '');
                return `
                    <tr class="${isEditing ? 'bg-amber-50' : isChecked ? 'bg-emerald-50/50' : 'bg-white hover:bg-gray-50'} transition group">
                        <td class="excel-row-num text-center"><input type="checkbox" class="row-checkbox cursor-pointer" data-id="${item.id}" ${isChecked ? 'checked' : ''}></td>
                        <td onclick="inspectCell('A${excelRow}', '${no}')" class="excel-cell-hover py-1.5 px-1 text-center text-gray-500 cursor-cell">${no}</td>
                        <td onclick="inspectCell('B${excelRow}', '${escapeHtml(item.date)}')" class="excel-cell-hover py-1.5 px-1.5 text-gray-800 cursor-cell">${escapeHtml(item.date)}</td>
                        ${!acc.hideCategoryField ? `<td onclick="inspectCell('C${excelRow}', '${escapeHtml(item.category || acc.defaultCategory)}')" class="excel-cell-hover py-1.5 px-1.5 text-gray-800 cursor-cell">${escapeHtml(item.category || acc.defaultCategory)}</td>` : ''}
                        <td onclick="inspectCell('D${excelRow}', '${escapeHtml(item.store || '')}')" class="excel-cell-hover py-1.5 px-1.5 text-gray-800 cursor-cell">${escapeHtml(item.store || '')}</td>
                        <td onclick="inspectCell('E${excelRow}', '${colEValue}')" class="excel-cell-hover py-1.5 px-1.5 text-right font-semibold text-emerald-700 cursor-cell">${colEValue !== '' ? formatNumber(colEValue) : ''}</td>
                        <td onclick="inspectCell('F${excelRow}', '${colFValue}')" class="excel-cell-hover py-1.5 px-1.5 text-right font-semibold ${isTatekaeFood ? 'text-rose-700' : 'text-gray-900'} cursor-cell">${colFValue !== '' ? (colFValue < 0 ? '-' + formatNumber(Math.abs(colFValue)) : formatNumber(colFValue)) : ''}</td>
                        <td onclick="inspectCell('G${excelRow}', '${subColContent}')" class="excel-cell-hover py-1.5 px-1.5 ${acc.hasCustomSubFields ? 'text-right font-semibold text-amber-800' : 'text-gray-600'} cursor-cell">${subColContent}</td>
                        ${acc.hasCustomSubFields ? `<td onclick="inspectCell('I${excelRow}', '${memoColContent}')" class="excel-cell-hover py-1.5 px-1.5 text-right font-semibold text-amber-800 cursor-cell">${memoColContent}</td>` : ''}
                        ${acc.hasPaymentDate ? `<td onclick="inspectCell('H${excelRow}', '${escapeHtml(paymentDateText)}')" class="excel-cell-hover py-1.5 px-1.5 text-gray-800 cursor-cell">${escapeHtml(paymentDateText)}</td>` : ''}
                        <td class="py-1 px-1 text-center bg-gray-50/80">
                            <div class="inline-flex items-center gap-0.5">
                                <button type="button" onclick="startEditEntry('${item.id}')" class="px-1 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 cursor-pointer">編集</button>
                                <button type="button" onclick="confirmDeleteEntry('${item.id}')" class="px-1 py-0.5 rounded text-[10px] font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 cursor-pointer">削除</button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

            const footEDisplay = currentAccountKey === 'tatekae' && summary.totalIncome < 0 ? `-${formatNumber(Math.abs(summary.totalIncome))}` : formatNumber(summary.totalIncome);
            const footFDisplay = currentAccountKey === 'tatekae' && summary.totalExpense < 0 ? `-${formatNumber(Math.abs(summary.totalExpense))}` : formatNumber(summary.totalExpense);
            excelSheet1Foot.innerHTML = `
                <tr class="bg-gray-100 font-bold text-gray-900 border-t-2 border-gray-300">
                    <td class="excel-row-num"></td>
                    <td colspan="${acc.hideCategoryField ? '3' : '4'}" class="py-1.5 px-2 text-right" style="color: ${acc.color};">合計</td>
                    <td class="py-1.5 px-1.5 text-right text-emerald-800">${footEDisplay}</td>
                    <td class="py-1.5 px-1.5 text-right text-rose-700">${footFDisplay}</td>
                    <td colspan="${footRightSpan}" class="py-1.5 px-2 text-[10.5px] text-gray-600">差額: ${summary.balance < 0 ? '-' : ''}${formatNumber(Math.abs(summary.balance))}円</td>
                </tr>
            `;

            document.querySelectorAll('.row-checkbox').forEach(chk => {
                chk.addEventListener('change', (e) => {
                    const id = e.target.dataset.id;
                    if (e.target.checked) selectedRowIds.add(id); else selectedRowIds.delete(id);
                    updateBulkActionBar(filteredEntries);
                });
            });
        }

        function renderSheet2(summary) {
            if (summary.rows.length === 0) {
                excelSheet2Body.innerHTML = `<tr><td class="excel-row-num py-6">2</td><td colspan="5" class="py-8 px-4 text-center text-gray-400">データがありません</td></tr>`;
                return;
            }
            excelSheet2Body.innerHTML = summary.rows.map((row, idx) => `
                <tr class="bg-white hover:bg-gray-50">
                    <td class="excel-row-num">${idx + 2}</td>
                    <td class="py-1.5 px-2 text-center"><span class="px-1.5 py-0.5 rounded text-[10px] font-semibold ${row.isIncome ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">${escapeHtml(row.type)}</span></td>
                    <td class="py-1.5 px-2 font-medium text-gray-800">${escapeHtml(row.store)}</td>
                    <td class="py-1.5 px-2 text-right text-gray-600">${row.count}件</td>
                    <td class="py-1.5 px-2 text-right font-semibold ${row.isIncome ? 'text-emerald-700' : row.amount < 0 ? 'text-rose-700' : 'text-gray-900'}">${row.amount < 0 ? '-' + formatNumber(Math.abs(row.amount)) : formatNumber(row.amount)}</td>
                    <td class="py-1.5 px-2 text-right text-gray-600">${row.ratio}</td>
                </tr>
            `).join('');
        }

        function switchSheetTab(sheetName) {
            activeSheet = sheetName;
            const acc = ACCOUNTS[currentAccountKey];
            const isS1 = sheetName === 'sheet1';
            sheet1Container.classList.toggle('hidden', !isS1);
            sheet2Container.classList.toggle('hidden', isS1);
            (isS1 ? tabSheet1Btn : tabSheet2Btn).style.color = (isS1 ? tabSheet1Btn : tabSheet2Btn).style.borderColor = acc.color;
            tabSheet1Btn.className = isS1 ? 'px-3 py-1 text-xs font-bold rounded-t-md bg-white border-b-2 shadow-sm transition cursor-pointer' : 'px-3 py-1 text-xs font-medium rounded-t-md bg-gray-200/80 hover:bg-gray-100 text-gray-600 transition cursor-pointer';
            tabSheet2Btn.className = !isS1 ? 'px-3 py-1 text-xs font-bold rounded-t-md bg-white border-b-2 shadow-sm transition cursor-pointer' : 'px-3 py-1 text-xs font-medium rounded-t-md bg-gray-200/80 hover:bg-gray-100 text-gray-600 transition cursor-pointer';
            requestAnimationFrame(adjustExcelPreviewHeight);
        }

        toggleFullscreenPreviewBtn.addEventListener('click', () => setPreviewFullscreen(!isPreviewFullscreen));

// アカウントタブ切り替え（イベント委任で確実に動作）
document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.main-tab-btn');
    if (!tabBtn) return;
    const key = tabBtn.dataset.account;
    if (key && typeof switchAccount === 'function') {
        e.preventDefault();
        switchAccount(key);
    }
});


// シート1/シート2タブ切り替え
if (typeof tabSheet1Btn !== 'undefined' && tabSheet1Btn) {
    tabSheet1Btn.addEventListener('click', () => switchSheetTab('sheet1'));
}
if (typeof tabSheet2Btn !== 'undefined' && tabSheet2Btn) {
    tabSheet2Btn.addEventListener('click', () => switchSheetTab('sheet2'));
}

// JSON / CSV 読み込みボタンとファイル選択処理
(function() {
    const loadJsonBtnEl = document.getElementById('loadJsonBtn');
    const loadDataFileEl = document.getElementById('loadDataFile');
    const loadSampleBtnEl = document.getElementById('loadSampleBtn');

    function parseCsvLine(line) {
        const result = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (inQuotes) {
                if (ch === '"' && line[i + 1] === '"') {
                    cur += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    cur += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === ',') {
                    result.push(cur);
                    cur = '';
                } else {
                    cur += ch;
                }
            }
        }
        result.push(cur);
        return result;
    }

    function normalizeDateStr(val) {
        const s = String(val || '').trim().replace(/\//g, '-');
        const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        if (!m) return getTodayString();
        return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    }

    function parseNumberLoose(val) {
        const n = Number(String(val || '').replace(/[^\d.-]/g, ''));
        return Number.isFinite(n) ? Math.abs(n) : 0;
    }

    function importEntriesToCurrentAccount(newEntries, mode = 'merge') {
        if (!Array.isArray(newEntries) || newEntries.length === 0) {
            showToast('読み込める明細データが見つかりませんでした', 'error');
            return;
        }
        const normalized = newEntries.map((row, idx) => {
            const isAccount3 = currentAccountKey === 'account3' || ('食費から立て替えた額' in row) || ('私のクレカで立て替えた額' in row);
            const rawStore = isAccount3
                ? (row.store ?? row['内容'] ?? '')
                : (row.store ?? row['店名'] ?? row['内容'] ?? '');
            const looksLikeType = typeof rawStore === 'string' && (rawStore.trim() === '支出' || rawStore.trim() === '収入');
            const storeVal = (isAccount3 && looksLikeType && row['内容']) ? String(row['内容']).trim() : String(rawStore || '').trim();
            const subAmtVal = isAccount3
                ? parseNumberLoose(row.subAmount ?? row['食費から立て替えた額'] ?? row['食費から立替'] ?? 0)
                : (row.subAmount ? parseNumberLoose(row.subAmount) : 0);
            const cardAdvVal = isAccount3
                ? (row.memo !== undefined && row.memo !== '' && !Number.isNaN(Number(String(row.memo).replace(/,/g, '')))
                    ? String(parseNumberLoose(row.memo))
                    : String(parseNumberLoose(row['私のクレカで立て替えた額'] ?? 0)))
                : String(row.memo || '');
            const amtVal = parseNumberLoose(row.amount ?? row['金額'] ?? row['支出'] ?? row['収入'] ?? (subAmtVal + Number(cardAdvVal || 0)));
            return {
                id: row.id || `imp_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
                date: normalizeDateStr(row.date ?? row['日付']),
                type: row.type || row['種類'] || ACCOUNTS[currentAccountKey].defaultType,
                category: isAccount3 ? '' : (row.category || ACCOUNTS[currentAccountKey].defaultCategory),
                store: storeVal,
                amount: amtVal,
                subAmount: subAmtVal,
                memo: cardAdvVal,
                paymentDate: isAccount3 ? '' : String(row.paymentDate || ''),
                createdAt: Date.now() + idx
            };
        });

        if (mode === 'replace') {
            accountData[currentAccountKey].entries = normalized;
        } else {
            accountData[currentAccountKey].entries.push(...normalized);
        }
        persistLocalData();
        renderAll();
        showToast(`${normalized.length}件のデータを読み込みました`);
    }

    if (loadJsonBtnEl && loadDataFileEl) {
        loadJsonBtnEl.addEventListener('click', () => {
            loadDataFileEl.value = '';
            loadDataFileEl.click();
        });

        loadDataFileEl.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                const text = String(reader.result || '').replace(/^\uFEFF/, '');
                const lowerName = file.name.toLowerCase();

                if (lowerName.endsWith('.json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
                    try {
                        const parsed = JSON.parse(text);
                        if (parsed && parsed.accounts && typeof parsed.accounts === 'object') {
                            let count = 0;
                            Object.keys(ACCOUNTS).forEach(k => {
                                if (parsed.accounts[k] && Array.isArray(parsed.accounts[k].entries)) {
                                    accountData[k].entries = parsed.accounts[k].entries;
                                    accountData[k].customStores = Array.isArray(parsed.accounts[k].customStores) ? parsed.accounts[k].customStores : [];
                                    try { localStorage.setItem(ACCOUNTS[k].storageKey, JSON.stringify(accountData[k])); } catch (_) {}
                                    window.syncAccountToFirebase?.(k, accountData[k]);
                                    count += parsed.accounts[k].entries.length;
                                }
                            });
                            renderAll();
                            showToast(`JSONから全アカウント（${count}件）を復元しました`);
                            return;
                        }
                        if (Array.isArray(parsed)) {
                            importEntriesToCurrentAccount(parsed, 'merge');
                            return;
                        }
                        if (parsed && Array.isArray(parsed.entries)) {
                            importEntriesToCurrentAccount(parsed.entries, 'merge');
                            return;
                        }
                        showToast('JSONの形式が対応していません', 'error');
                    } catch (err) {
                        console.error(err);
                        showToast('JSONの読み込みに失敗しました', 'error');
                    }
                    return;
                }

                // CSV 読み込み（家計簿CSV / クレカ明細CSV両対応）
                const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
                if (lines.length <= 1) {
                    showToast('CSVデータが空です', 'error');
                    return;
                }
                const headers = parseCsvLine(lines[0]).map(h => h.trim());
                const entries = [];
                for (let i = 1; i < lines.length; i++) {
                    const cols = parseCsvLine(lines[i]);
                    if (cols.every(c => !c.trim())) continue;
                    const row = {};
                    headers.forEach((h, idx) => { row[h] = cols[idx] ?? ''; });

                    // クレカ明細CSV形式（利用日, 利用先, 利用金額, 支払区分...）の判定
                    if ('利用日' in row || '利用金額' in row) {
                        entries.push({
                            date: row['利用日'] || row['日付'] || '',
                            type: '支出',
                            category: row['カード'] || row['分類'] || ACCOUNTS[currentAccountKey].defaultCategory,
                            store: row['利用先'] || row['店名'] || '',
                            amount: row['利用金額'] || row['金額'] || 0,
                            memo: row['備考'] || row['メモ'] || '',
                            paymentDate: row['支払日'] || row['引落予定日'] || ''
                        });
                    } else if ('食費から立て替えた額' in row || '私のクレカで立て替えた額' in row || currentAccountKey === 'account3') {
                        const foodAdv = parseNumberLoose(row['食費から立て替えた額'] ?? row['食費から立替'] ?? 0);
                        const myCardAdv = parseNumberLoose(row['私のクレカで立て替えた額'] ?? row['私がたてかえた分'] ?? 0);
                        const directAmount = parseNumberLoose(row['金額'] || row['利用金額'] || row['額']);
                        const resolvedAmount = directAmount > 0 ? directAmount : (foodAdv + myCardAdv);
                        entries.push({
                            date: row['日付'] || cols[0] || '',
                            type: row['種類'] || row['区分'] || '支出',
                            category: '',
                            store: row['内容'] || row['店名'] || cols[2] || '',
                            amount: resolvedAmount,
                            subAmount: foodAdv,
                            memo: String(myCardAdv || ''),
                            paymentDate: ''
                        });
                    } else {
                        const inc = parseNumberLoose(row['収入'] || row['入金'] || row['私がたてかえた分']);
                        const exp = parseNumberLoose(row['支出'] || row['出金'] || row['食費から自分のものを支払った分']);
                        const directAmount = parseNumberLoose(row['金額'] || row['利用金額'] || row['額']);
                        const type = row['種類'] || row['区分'] || (inc > 0 ? '収入' : '支出');
                        const resolvedAmount = directAmount > 0 ? directAmount : (inc > 0 ? inc : exp);
                        entries.push({
                            date: row['日付'] || cols[0] || '',
                            type,
                            category: row['クレジットカード'] || row['分類'] || cols[1] || ACCOUNTS[currentAccountKey].defaultCategory,
                            store: row['店名'] || row['内容'] || cols[2] || '',
                            amount: resolvedAmount,
                            memo: row['メモ'] || row['備考'] || '',
                            paymentDate: row['引落予定日'] || ''
                        });
                    }
                }
                importEntriesToCurrentAccount(entries, 'merge');
            };
            reader.readAsText(file, 'UTF-8');
        });
    }

    if (loadSampleBtnEl) {
        loadSampleBtnEl.addEventListener('click', () => {
            const today = getTodayString();
            const ym = today.slice(0, 7);
            const samples = [
                { date: `${ym}-01`, type: '支出', category: ACCOUNTS[currentAccountKey].defaultCategory, store: 'マツモト', amount: 2480, memo: 'サンプル食料品' },
                { date: `${ym}-03`, type: '支出', category: ACCOUNTS[currentAccountKey].defaultCategory, store: 'CAINZ', amount: 1580, memo: 'サンプル日用品' },
                { date: `${ym}-05`, type: '収入', category: ACCOUNTS[currentAccountKey].defaultCategory, store: '給与・補填', amount: 50000, memo: 'サンプル入金' }
            ];
            openConfirmModal(
                'サンプルデータの読み込み',
                `現在のタブ（${ACCOUNTS[currentAccountKey].name}）にサンプル明細3件を追加しますか？`,
                () => {
                    importEntriesToCurrentAccount(samples, 'merge');
                }
            );
        });
    }
})();

