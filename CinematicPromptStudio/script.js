/* =========================================================
   CINEMATIC PROMPT STUDIO
   JavaScript
   ========================================================= */


/* ---------------------------------------------------------
   1. 基本設定
--------------------------------------------------------- */

const DB_NAME = "CinematicPromptStudioDB";
const DB_VERSION = 1;

let db = null;

let categories = [];
let effects = [];

let selectedCategory = "camera";
let selectedEffects = new Set();

let editingEffectId = null;
let previewObjectUrl = null;


/* ---------------------------------------------------------
   2. HTML要素の取得
--------------------------------------------------------- */

const introScreen = document.getElementById("introScreen");
const startButton = document.getElementById("startButton");
const introSparkles = document.getElementById("introSparkles");

const mainApp = document.getElementById("mainApp");

const sceneInput = document.getElementById("sceneInput");
const actionInput = document.getElementById("actionInput");

const categoryButtons = document.querySelectorAll(".category-button");

const selectedEffectsArea = document.getElementById("selectedEffects");
const selectedCount = document.getElementById("selectedCount");

const libraryTitle = document.getElementById("libraryTitle");
const libraryDescription = document.getElementById("libraryDescription");
const libraryCount = document.getElementById("libraryCount");
const effectSearch = document.getElementById("effectSearch");
const clearSearchButton = document.getElementById("clearSearchButton");
const effectLibrary = document.getElementById("effectLibrary");

const promptOutput = document.getElementById("promptOutput");
const generatePromptButton = document.getElementById("generatePromptButton");
const copyPromptButton = document.getElementById("copyPromptButton");
const clearPromptButton = document.getElementById("clearPromptButton");

const openRegisterButton = document.getElementById("openRegisterButton");
const exportJsonButton = document.getElementById("exportJsonButton");
const importJsonButton = document.getElementById("importJsonButton");
const importJsonInput = document.getElementById("importJsonInput");

const registerModal = document.getElementById("registerModal");
const effectForm = document.getElementById("effectForm");
const effectIdInput = document.getElementById("effectId");
const effectCategory = document.getElementById("effectCategory");
const customCategory = document.getElementById("customCategory");
const effectName = document.getElementById("effectName");
const effectDescription = document.getElementById("effectDescription");
const effectGif = document.getElementById("effectGif");
const gifPreview = document.getElementById("gifPreview");

const closeRegisterButton = document.getElementById("closeRegisterButton");
const cancelRegisterButton = document.getElementById("cancelRegisterButton");

const toastMessage = document.getElementById("toastMessage");


/* ---------------------------------------------------------
   3. 共通関数
--------------------------------------------------------- */

function createId() {
    if (window.crypto && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return "id-" + Date.now() + "-" +
        Math.random().toString(36).slice(2);
}


function showToast(message) {
    if (!toastMessage) return;

    toastMessage.textContent = message;
    toastMessage.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toastMessage.classList.remove("show");
    }, 2800);
}


function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => {
        const map = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return map[char];
    });
}


/* ---------------------------------------------------------
   4. IndexedDB
--------------------------------------------------------- */

function openDatabase() {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = event => {

            const database = event.target.result;

            if (!database.objectStoreNames.contains("effects")) {
                database.createObjectStore("effects", {
                    keyPath: "id"
                });
            }

            if (!database.objectStoreNames.contains("categories")) {
                database.createObjectStore("categories", {
                    keyPath: "id"
                });
            }
        };

        request.onsuccess = () => {
            resolve(request.result);
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}


function getAllRecords(storeName) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readonly");
        const store = transaction.objectStore(storeName);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}


function saveRecord(storeName, record) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        transaction.objectStore(storeName).put(record);

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}


function deleteRecord(storeName, id) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        transaction.objectStore(storeName).delete(id);

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}


function replaceAllRecords(newCategories, newEffects) {
    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["categories", "effects"],
            "readwrite"
        );

        const categoryStore = transaction.objectStore("categories");
        const effectStore = transaction.objectStore("effects");

        categoryStore.clear();
        effectStore.clear();

        newCategories.forEach(category => {
            categoryStore.put(category);
        });

        newEffects.forEach(effect => {
            effectStore.put(effect);
        });

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}


/* ---------------------------------------------------------
   5. 初期データ読み込み
--------------------------------------------------------- */

async function initializeData() {

    categories = await getAllRecords("categories");
    effects = await getAllRecords("effects");

    // 初回起動時だけ prompts.json の初期辞書を読み込む。
    // すでに登録データがある場合は、ユーザーのデータを上書きしない。
    if (effects.length === 0 && !categories.some(category => category.id === "visual-style")) {

        const response = await fetch("prompts.json");

        if (!response.ok) {
            throw new Error("prompts.json を読み込めませんでした。");
        }

        const seedData = await response.json();

        if (!Array.isArray(seedData.categories) || !Array.isArray(seedData.effects)) {
            throw new Error("prompts.json のデータ形式が正しくありません。");
        }

        const seedEffects = seedData.effects.map(effect => {
            const category = seedData.categories.find(item => item.id === effect.categoryId);
            return {
                ...effect,
                categoryName: category?.name || category?.nameJa || "",
                gifData: effect.gifData || null,
                promptText: effect.promptText || effect.name
            };
        });

        await replaceAllRecords(seedData.categories, seedEffects);

        categories = [...seedData.categories];
        effects = [...seedEffects];
    }

    // 選択中カテゴリーが現在のデータに存在しない場合は先頭へ
    if (!categories.some(category => category.id === selectedCategory)) {
        selectedCategory = categories[0]?.id || "visual-style";
    }

    // 既存データにも promptText / categoryName がない場合の補完
    effects = effects.map(effect => {
        const category = categories.find(item => item.id === effect.categoryId);
        return {
            ...effect,
            categoryName: effect.categoryName || category?.name || category?.nameJa || "",
            promptText: effect.promptText || effect.name,
            gifData: effect.gifData || null
        };
    });

    renderCategories();
    renderLibrary();
    renderSelectedEffects();
}
/* ---------------------------------------------------------
   6. オープニング演出
--------------------------------------------------------- */

function startOpeningAnimation() {

    if (!startButton || !introScreen) return;

    startButton.disabled = true;
    startButton.textContent = "PLEASE WAIT...";

    const sparkleCount = 75;

    for (let i = 0; i < sparkleCount; i++) {

        const sparkle = document.createElement("span");

        sparkle.className = "sparkle";

        sparkle.style.left = Math.random() * 100 + "%";
        sparkle.style.top = Math.random() * 100 + "%";

        sparkle.style.animationDelay =
            Math.random() * 1.5 + "s";

        sparkle.style.animationDuration =
            (2 + Math.random() * 2) + "s";

        sparkle.style.transform =
            "scale(" + (0.5 + Math.random() * 1.8) + ")";

        introSparkles.appendChild(sparkle);
    }

    // 約4秒間、キラキラ演出を楽しむ

    setTimeout(() => {

        introScreen.style.transition = "opacity 0.8s ease";
        introScreen.style.opacity = "0";

        setTimeout(() => {

            introScreen.hidden = true;

            mainApp.hidden = false;

            mainApp.style.opacity = "0";
            mainApp.style.transition = "opacity 0.8s ease";

            requestAnimationFrame(() => {
                mainApp.style.opacity = "1";
            });

        }, 850);

    }, 3000);
}


/* ---------------------------------------------------------
   7. カテゴリー表示
--------------------------------------------------------- */

function renderCategories() {

    const existingButtons = document.querySelectorAll(".category-button");

    const buttonContainer = document.getElementById("categoryList") ||
        (existingButtons.length ? existingButtons[0].parentElement :
        document.querySelector(".category-section"));

    if (!buttonContainer) return;

    buttonContainer.querySelectorAll(".category-button").forEach(button => {
        button.remove();
    });

    categories.forEach(category => {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "category-button";
        button.dataset.category = category.id;

        button.textContent =
            (category.icon || "✧") + " " + category.name;

        if (category.id === selectedCategory) {
            button.classList.add("active");
        }

        button.addEventListener("click", () => {

            selectedCategory = category.id;

            document.querySelectorAll(".category-button").forEach(item => {
                item.classList.toggle(
                    "active",
                    item.dataset.category === selectedCategory
                );
            });

            renderLibrary();
        });

        buttonContainer.appendChild(button);
    });

    updateCategorySelect();
}


function updateCategorySelect() {

    if (!effectCategory) return;

    const currentValue = effectCategory.value;

    effectCategory.innerHTML = "";

    categories.forEach(category => {

        const option = document.createElement("option");

        option.value = category.id;
        option.textContent = category.name;

        effectCategory.appendChild(option);
    });

    if (categories.some(category => category.id === currentValue)) {
        effectCategory.value = currentValue;
    }
}


/* ---------------------------------------------------------
   8. GIFライブラリ表示
--------------------------------------------------------- */

function renderLibrary() {

    if (!effectLibrary) return;

    const category = categories.find(
        item => item.id === selectedCategory
    );

    if (!category) return;

    if (libraryTitle) {
        libraryTitle.textContent = category.name;
    }

    if (libraryDescription) {
        libraryDescription.textContent = category.description || category.nameJa || "";
    }

    const searchWord = (effectSearch?.value || "")
        .trim()
        .toLowerCase();

    const visibleEffects = effects.filter(effect => {

        const sameCategory = effect.categoryId === selectedCategory;

        const matchesSearch =
            (effect.name || "").toLowerCase().includes(searchWord) ||
            (effect.promptText || "").toLowerCase().includes(searchWord) ||
            (effect.description || "").toLowerCase().includes(searchWord);

        return sameCategory && matchesSearch;
    });

    if (libraryCount) {
        libraryCount.textContent = visibleEffects.length;
    }

    effectLibrary.replaceChildren();

    if (visibleEffects.length === 0) {

        const emptyMessage = document.createElement("div");

        emptyMessage.className = "empty-message";

        emptyMessage.textContent = effects.some(
            effect => effect.categoryId === selectedCategory
        )
            ? "検索結果がありません。"
            : "まだ演出が登録されていません。";

        effectLibrary.appendChild(emptyMessage);

        return;
    }

    visibleEffects.forEach(effect => {

        const card = document.createElement("article");

        card.className = "effect-card";

        card.dataset.id = effect.id;

        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");

        if (selectedEffects.has(effect.id)) {
            card.classList.add("selected");
        }

        // GIF画像

        const gifArea = document.createElement("div");
        gifArea.className = "effect-gif";

        if (effect.gifData) {
            const image = document.createElement("img");
            image.src = effect.gifData;
            image.alt = effect.name;
            gifArea.appendChild(image);
        } else {
            const placeholder = document.createElement("div");
            placeholder.className = "gif-placeholder";
            placeholder.textContent = "✧";
            gifArea.appendChild(placeholder);
        }

        // 説明エリア

        const info = document.createElement("div");
        info.className = "effect-info";

        const name = document.createElement("h3");
        name.className = "effect-name";
        name.textContent = effect.name;

        const description = document.createElement("p");
        description.className = "effect-description";
        description.textContent = effect.description || "";

        const categoryLabel = document.createElement("span");
        categoryLabel.className = "effect-category";
        categoryLabel.textContent = effect.categoryName || "";

        const selectedMark = document.createElement("span");
        selectedMark.className = "effect-selected-mark";
        selectedMark.textContent = "SELECTED";

        info.append(
            name,
            description,
            categoryLabel,
            selectedMark
        );

        // 編集・削除ボタン

        const actions = document.createElement("div");
        actions.className = "effect-card-actions";

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.textContent = "編集";

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "削除";

        editButton.addEventListener("click", event => {
            event.stopPropagation();
            openEditModal(effect.id);
        });

        deleteButton.addEventListener("click", event => {
            event.stopPropagation();
            deleteEffect(effect.id);
        });

        actions.append(editButton, deleteButton);

        card.append(gifArea, info, actions);

        // カード選択

        card.addEventListener("click", () => {
            toggleEffectSelection(effect.id);
        });

        card.addEventListener("keydown", event => {

            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleEffectSelection(effect.id);
            }
        });

        effectLibrary.appendChild(card);
    });
}


/* ---------------------------------------------------------
   9. 演出の選択・解除
--------------------------------------------------------- */

function toggleEffectSelection(id) {

    if (selectedEffects.has(id)) {
        selectedEffects.delete(id);
    } else {
        selectedEffects.add(id);
    }

    renderLibrary();
    renderSelectedEffects();
}


function renderSelectedEffects() {

    if (!selectedEffectsArea) return;

    selectedEffectsArea.replaceChildren();

    const selectedItems = effects.filter(effect =>
        selectedEffects.has(effect.id)
    );

    if (selectedCount) {
        selectedCount.textContent = selectedItems.length;
    }

    selectedItems.forEach(effect => {

        const tag = document.createElement("span");

        tag.className = "selected-effect-tag";
        tag.textContent = effect.name;

        const removeButton = document.createElement("button");

        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", effect.name + "を解除");

        removeButton.addEventListener("click", () => {

            selectedEffects.delete(effect.id);

            renderSelectedEffects();
            renderLibrary();
        });

        tag.appendChild(removeButton);

        selectedEffectsArea.appendChild(tag);
    });
}
/* ---------------------------------------------------------
   10. GIFファイル読み込み
--------------------------------------------------------- */

function fileToDataUrl(file) {

    return new Promise((resolve, reject) => {

        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(file);
    });
}


function showGifPreview(source) {

    if (!gifPreview) return;

    gifPreview.replaceChildren();

    if (!source) return;

    const image = document.createElement("img");

    image.src = source;
    image.alt = "GIF preview";

    gifPreview.appendChild(image);
}


if (effectGif) {

    effectGif.addEventListener("change", () => {

        const file = effectGif.files[0];

        if (!file) return;

        const isGif =
            file.type === "image/gif" ||
            file.name.toLowerCase().endsWith(".gif");

        if (!isGif) {

            showToast("GIFファイルを選択してください。");

            effectGif.value = "";

            return;
        }

        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
        }

        previewObjectUrl = URL.createObjectURL(file);

        showGifPreview(previewObjectUrl);
    });
}


/* ---------------------------------------------------------
   11. 登録モーダル
--------------------------------------------------------- */

function openRegisterModal() {

    editingEffectId = null;

    effectForm.reset();

    effectIdInput.value = "";

    customCategory.value = "";

    showGifPreview("");

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }

    if (effectCategory) {
        effectCategory.value = selectedCategory;
    }

    registerModal.classList.add("show");
}


function closeRegisterModal() {

    registerModal.classList.remove("show");

    effectForm.reset();

    showGifPreview("");

    editingEffectId = null;

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }
}


function openEditModal(id) {

    const effect = effects.find(item => item.id === id);

    if (!effect) return;

    editingEffectId = id;

    effectForm.reset();

    effectIdInput.value = effect.id;

    effectCategory.value = effect.categoryId;

    effectName.value = effect.name;

    effectDescription.value = effect.description || "";

    customCategory.value = "";

    effectGif.value = "";

    showGifPreview(effect.gifData);

    registerModal.classList.add("show");
}


/* ---------------------------------------------------------
   12. カテゴリーの新規作成
--------------------------------------------------------- */

async function getOrCreateCategory() {

    const customName = customCategory.value.trim();

    // 新しいカテゴリー名が入力されている場合

    if (customName) {

        const existing = categories.find(category =>
            category.name.toLowerCase() === customName.toLowerCase()
        );

        if (existing) {
            return existing;
        }

        const newCategory = {
            id: "custom-" + createId(),
            name: customName,
            description: "カスタムカテゴリー",
            icon: "✧"
        };

        categories.push(newCategory);

        await saveRecord("categories", newCategory);

        renderCategories();

        return newCategory;
    }

    return categories.find(category =>
        category.id === effectCategory.value
    );
}


/* ---------------------------------------------------------
   13. 演出の登録・編集
--------------------------------------------------------- */

if (effectForm) {

    effectForm.addEventListener("submit", async event => {

        event.preventDefault();

        try {

            const name = effectName.value.trim();
            const description = effectDescription.value.trim();

            if (!name) {
                showToast("英語のプロンプト名を入力してください。");
                return;
            }

            const file = effectGif.files[0];

            const oldEffect = editingEffectId
                ? effects.find(item => item.id === editingEffectId)
                : null;

            let gifData = oldEffect?.gifData || null;

            if (file) {

                const isGif =
                    file.type === "image/gif" ||
                    file.name.toLowerCase().endsWith(".gif");

                if (!isGif) {
                    showToast("GIFファイルを選択してください。");
                    return;
                }

                gifData = await fileToDataUrl(file);
            }

            const category = await getOrCreateCategory();

            if (!category) {
                showToast("カテゴリーを選択してください。");
                return;
            }

            const now = new Date().toISOString();

            const record = {
                id: editingEffectId || createId(),
                categoryId: category.id,
                categoryName: category.name,
                name: name,
                description: description,
                promptText: oldEffect?.promptText || name,
                gifData: gifData || null,
                createdAt: oldEffect?.createdAt || now,
                updatedAt: now
            };

            await saveRecord("effects", record);

            effects = await getAllRecords("effects");

            selectedCategory = category.id;

            selectedEffects.add(record.id);

            renderCategories();
            renderLibrary();
            renderSelectedEffects();

            closeRegisterModal();

            showToast(
                editingEffectId
                    ? "演出を更新しました！"
                    : "新しい演出を登録しました！"
            );

        } catch (error) {

            console.error(error);

            showToast(
                "保存できませんでした。容量やブラウザの設定を確認してください。"
            );
        }
    });
}


/* ---------------------------------------------------------
   14. 演出の削除
--------------------------------------------------------- */

async function deleteEffect(id) {

    const effect = effects.find(item => item.id === id);

    if (!effect) return;

    const confirmed = confirm(
        "「" + effect.name + "」を削除しますか？"
    );

    if (!confirmed) return;

    try {

        await deleteRecord("effects", id);

        effects = effects.filter(item => item.id !== id);

        selectedEffects.delete(id);

        renderLibrary();
        renderSelectedEffects();

        showToast("演出を削除しました。");

    } catch (error) {

        console.error(error);

        showToast("削除できませんでした。");
    }
}
/* ---------------------------------------------------------
   15. プロンプト生成
--------------------------------------------------------- */

function generatePrompt() {

    const scene = sceneInput.value.trim();
    const action = actionInput.value.trim();

    const selectedItems = effects.filter(effect =>
        selectedEffects.has(effect.id)
    );

    if (!scene && !action && selectedItems.length === 0) {

        showToast("シーン・動作・演出を入力または選択してください。");

        return;
    }

    const promptParts = [];

    promptParts.push(
        "Create a cinematic video with the following direction."
    );

    if (scene) {
        promptParts.push(
            "Scene: " + scene + "."
        );
    }

    if (action) {
        promptParts.push(
            "Subject action: " + action + "."
        );
    }

    if (selectedItems.length > 0) {

        promptParts.push("Visual direction:");

        selectedItems.forEach(effect => {

            promptParts.push(
                "- " + (effect.promptText || effect.name) + "."
            );
        });
    }

    promptParts.push(
        "Maintain a coherent visual style, natural motion, and cinematic composition."
    );

    promptOutput.value = promptParts.join("\n\n");

    showToast("プロンプトを生成しました！");
}


/* ---------------------------------------------------------
   16. プロンプトのコピー
--------------------------------------------------------- */

async function copyPrompt() {

    const text = promptOutput.value.trim();

    if (!text) {
        showToast("コピーするプロンプトがありません。");
        return;
    }

    try {

        await navigator.clipboard.writeText(text);

        showToast("プロンプトをコピーしました！");

    } catch (error) {

        // Clipboard APIが使えない場合の代替処理

        promptOutput.focus();
        promptOutput.select();

        const success = document.execCommand("copy");

        if (success) {
            showToast("プロンプトをコピーしました！");
        } else {
            showToast("コピーできませんでした。手動でコピーしてください。");
        }
    }
}


/* ---------------------------------------------------------
   17. JSONエクスポート
   GIF画像データも含めて保存する
--------------------------------------------------------- */

async function exportJson() {

    try {

        const allCategories = await getAllRecords("categories");
        const allEffects = await getAllRecords("effects");

        const backupData = {
            format: "CINEMATIC_PROMPT_STUDIO",
            version: 1,
            exportedAt: new Date().toISOString(),
            categories: allCategories,
            effects: allEffects
        };

        const json = JSON.stringify(backupData, null, 2);

        const blob = new Blob(
            [json],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        const date = new Date()
            .toISOString()
            .slice(0, 10);

        link.href = url;

        link.download =
            "CINEMATIC_PROMPT_STUDIO_" + date + ".json";

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

        showToast("JSONバックアップを保存しました！");

    } catch (error) {

        console.error(error);

        showToast("バックアップを作成できませんでした。");
    }
}


/* ---------------------------------------------------------
   18. JSONインポート
   既存データをバックアップ内容に置き換える
--------------------------------------------------------- */

async function importJsonFile(file) {

    if (!file) return;

    try {

        const text = await file.text();

        const data = JSON.parse(text);

        if (
            data.format !== "CINEMATIC_PROMPT_STUDIO" ||
            !Array.isArray(data.categories) ||
            !Array.isArray(data.effects)
        ) {

            showToast("このJSONファイルは読み込めません。");

            return;
        }

        const validCategories = data.categories.every(category =>
            category &&
            typeof category.id === "string" &&
            typeof category.name === "string"
        );

        const validEffects = data.effects.every(effect =>
            effect &&
            typeof effect.id === "string" &&
            typeof effect.categoryId === "string" &&
            typeof effect.name === "string" &&
            (effect.gifData == null ||
                (typeof effect.gifData === "string" &&
                effect.gifData.startsWith("data:image/gif")))
        );

        if (!validCategories || !validEffects) {

            showToast("JSON内のデータ形式が正しくありません。");

            return;
        }

        const confirmed = confirm(
            "現在の登録データを、JSONファイルの内容に置き換えます。\n\n" +
            "登録済みの演出やカテゴリーも入れ替わります。\n" +
            "続行しますか？"
        );

        if (!confirmed) return;

        const importedEffects = data.effects.map(effect => {
            const category = data.categories.find(item => item.id === effect.categoryId);
            return {
                ...effect,
                categoryName: effect.categoryName || category?.name || category?.nameJa || "",
                promptText: effect.promptText || effect.name,
                gifData: effect.gifData || null
            };
        });

        await replaceAllRecords(
            data.categories,
            importedEffects
        );

        categories = [...data.categories];
        effects = [...importedEffects];

        selectedEffects.clear();

        selectedCategory = categories[0]?.id || "visual-style";

        renderCategories();
        renderLibrary();
        renderSelectedEffects();

        showToast("バックアップを復元しました！");

    } catch (error) {

        console.error(error);

        showToast(
            "読み込みに失敗しました。JSONファイルを確認してください。"
        );
    }
}


/* ---------------------------------------------------------
   19. イベント登録
--------------------------------------------------------- */

// START

startButton?.addEventListener("click", startOpeningAnimation);


// 演出登録

openRegisterButton?.addEventListener("click", openRegisterModal);


// モーダルを閉じる

closeRegisterButton?.addEventListener("click", closeRegisterModal);

cancelRegisterButton?.addEventListener("click", closeRegisterModal);


// モーダルの外側をクリックした場合

registerModal?.addEventListener("click", event => {

    if (event.target === registerModal) {
        closeRegisterModal();
    }
});


// 検索

effectSearch?.addEventListener("input", renderLibrary);


// 検索クリア

clearSearchButton?.addEventListener("click", () => {

    effectSearch.value = "";

    renderLibrary();
});


// プロンプト生成

generatePromptButton?.addEventListener("click", generatePrompt);


// コピー

copyPromptButton?.addEventListener("click", copyPrompt);


// プロンプトクリア

clearPromptButton?.addEventListener("click", () => {

    promptOutput.value = "";

    showToast("プロンプトをクリアしました。");
});


// JSONエクスポート

exportJsonButton?.addEventListener("click", exportJson);


// JSONインポートボタン

importJsonButton?.addEventListener("click", () => {
    importJsonInput.click();
});


// JSONファイル選択

importJsonInput?.addEventListener("change", async () => {

    const file = importJsonInput.files[0];

    if (file) {
        await importJsonFile(file);
    }

    importJsonInput.value = "";
});


/* ---------------------------------------------------------
   20. アプリ起動
--------------------------------------------------------- */

async function initializeApp() {

    try {

        db = await openDatabase();

        await initializeData();

    } catch (error) {

        console.error(error);

        showToast(
            "データベースを開けませんでした。ブラウザの設定を確認してください。"
        );
    }
}


initializeApp();