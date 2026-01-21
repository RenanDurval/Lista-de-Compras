
// --- CONFIGURAÇÃO DO SUPABASE ---
// Substitua as strings vazias abaixo com suas chaves do Supabase
const SUPABASE_URL = 'https://ikoyaxjohqjilxngasbt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_p-85lqEyupgJD9bZ0w_crg_SV7IVHpx';

// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
    // Check if keys are configured
    if (!SUPABASE_URL || !SUPABASE_KEY) {
        showConfigModal();
        return;
    }

    // Initialize Supabase
    const { createClient } = supabase;
    const _supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

    // --- Elements ---
    const itemInput = document.getElementById('itemInput');
    const unitInput = document.getElementById('unitInput'); // New
    const categoryInput = document.getElementById('categoryInput');
    const addButton = document.getElementById('addButton');
    const listContainer = document.getElementById('listContainer');
    const emptyState = document.getElementById('emptyState');
    const totalPriceLabel = document.getElementById('totalPrice');
    const itemsCountLabel = document.getElementById('itemsCount');
    const clearAllBtn = document.getElementById('clearAll');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const micBtn = document.getElementById('micBtn');
    const whatsappBtn = document.getElementById('whatsappBtn');

    // --- State ---
    let items = [];
    let currentFilter = 'all';

    const CATEGORIES = {
        'hortifruti': { label: '🍎 Hortifruti', color: 'var(--cat-hortifruti)' },
        'padaria': { label: '🥖 Padaria', color: 'var(--cat-padaria)' },
        'carnes': { label: '🥩 Carnes', color: 'var(--cat-carnes)' },
        'frios': { label: '🧀 Frios', color: 'var(--cat-frios)' },
        'bebidas': { label: '🥤 Bebidas', color: 'var(--cat-bebidas)' },
        'limpeza': { label: '🧹 Limpeza', color: 'var(--cat-limpeza)' },
        'higiene': { label: '🧴 Higiene', color: 'var(--cat-higiene)' },
        'outros': { label: '📦 Outros', color: 'var(--cat-outros)' }
    };

    // --- Config & Listeners ---

    // Initial Load
    await fetchItems();

    // Realtime Subscription
    _supabase
        .channel('public:items')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, (payload) => {
            // Simply re-fetch everything to keep it simple and consistent
            // Optimization: Handle INSERT/UPDATE/DELETE locally
            fetchItems();
        })
        .subscribe();

    addButton.addEventListener('click', handleAddItem);
    itemInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleAddItem();
    });

    clearAllBtn.addEventListener('click', async () => {
        if (confirm('Deseja apagar TODOS os itens do banco de dados?')) {
            const { error } = await _supabase.from('items').delete().neq('id', 0); // Hack to delete all
            if (error) console.error(error);
            // fetchItems will be triggered by realtime, but let's update UI optimistically
            items = [];
            render();
        }
    });

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            render();
        });
    });

    whatsappBtn.addEventListener('click', shareOnWhatsApp);
    micBtn.addEventListener('click', toggleVoiceRecognition);

    // --- Core Functions ---

    async function fetchItems() {
        const { data, error } = await _supabase
            .from('items')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Erro ao buscar itens:', error);
            return;
        }

        items = data;
        render();
    }

    async function handleAddItem() {
        const rawText = itemInput.value.trim();
        if (!rawText) return;

        let quantity = 1;
        let name = rawText;

        // Regex Basic Parser
        const qtyMatch = rawText.match(/^(\d+)[x\s]+(.+)/i);
        if (qtyMatch) {
            quantity = parseInt(qtyMatch[1]);
            name = qtyMatch[2];
        }

        const newItem = {
            name: capitalize(name),
            category: categoryInput.value,
            quantity: quantity,
            measure_unit: unitInput.value, // New
            price: 0,
            completed: false
        };

        // UI Optimistic Update (Optional, skipping for simplicity vs reliability)
        // Let's rely on Supabase return or Realtime? 
        // For best UX: waiting for DB might be slow.
        // Let's wait for insert to clear input.

        itemInput.disabled = true;
        const { error } = await _supabase.from('items').insert([newItem]);
        itemInput.disabled = false;

        if (error) {
            alert('Erro ao salvar no banco!');
            console.error(error);
            return;
        }

        itemInput.value = '';
        itemInput.focus();
        // Render will happen via Realtime or we can call fetchItems()
        fetchItems();
    }

    async function toggleItem(id, currentStatus) {
        const { error } = await _supabase
            .from('items')
            .update({ completed: !currentStatus })
            .eq('id', id);

        if (error) console.error(error);
    }

    async function deleteItem(id) {
        const { error } = await _supabase.from('items').delete().eq('id', id);
        if (error) console.error(error);
    }

    async function updateItemData(id, field, value) {
        // Debounce could be good here for inputs, but let's keep it simple
        const { error } = await _supabase
            .from('items')
            .update({ [field]: value })
            .eq('id', id);

        if (error) console.error(error);

        // Locally update to reflect price change immediately in Total
        items = items.map(i => i.id === id ? { ...i, [field]: value } : i);
        updateSummary();
    }

    // --- Render Logic (Same as v2) ---
    function render() {
        listContainer.innerHTML = '';

        let filtered = items;
        if (currentFilter === 'active') filtered = items.filter(i => !i.completed);
        if (currentFilter === 'completed') filtered = items.filter(i => i.completed);

        if (filtered.length === 0) {
            emptyState.classList.remove('hidden');
        } else {
            emptyState.classList.add('hidden');
        }

        const presentCategories = [...new Set(filtered.map(i => i.category))];
        const sortedCats = Object.keys(CATEGORIES).filter(c => presentCategories.includes(c));

        sortedCats.forEach(catKey => {
            const catItems = filtered.filter(i => i.category === catKey);

            const groupDiv = document.createElement('div');
            groupDiv.className = 'category-group';

            const title = document.createElement('div');
            title.className = 'category-title';
            title.innerHTML = `${CATEGORIES[catKey].label}`;
            title.style.color = CATEGORIES[catKey].color;
            groupDiv.appendChild(title);

            const ul = document.createElement('ul');
            ul.className = 'shopping-list';

            catItems.forEach(item => {
                const li = createItemElement(item);
                ul.appendChild(li);
            });

            groupDiv.appendChild(ul);
            listContainer.appendChild(groupDiv);
        });

        updateSummary();
    }

    function createItemElement(item) {
        const li = document.createElement('li');
        li.className = `list-item ${item.completed ? 'completed' : ''}`;

        li.innerHTML = `
            <div class="checkbox-visual">
                <i class="ph-bold ph-check"></i>
            </div>
            
            <div class="item-content">
                <span class="item-name">${item.name}</span>
                <div class="item-meta">
                    <div class="item-visual-qty">
                    <span class="qty-val">${item.quantity}</span>
                    <span class="qty-unit">${item.measure_unit || 'un'}</span>
                </div>
                <div class="item-meta">
                     <!-- Qty input for edit (simplified to number only for now, unit read-only in list) -->
                    <input type="number" class="meta-input qty" value="${item.quantity}" min="0.1" step="0.1" style="width: 50px;">
                    <label>R$</label>
                    <input type="number" class="meta-input price" value="${item.price > 0 ? Number(item.price).toFixed(2) : ''}" placeholder="0.00" step="0.50" min="0">
                </div>
            </div>

            <button class="delete-btn">
                <i class="ph ph-trash"></i>
            </button>
        `;

        const checkArea = li.querySelector('.checkbox-visual');
        const nameArea = li.querySelector('.item-name');

        // Click events
        [checkArea, nameArea].forEach(el => {
            el.addEventListener('click', () => toggleItem(item.id, item.completed));
        });

        const qtyInput = li.querySelector('.qty');
        const priceInput = li.querySelector('.price');

        qtyInput.addEventListener('click', e => e.stopPropagation());
        priceInput.addEventListener('click', e => e.stopPropagation());

        qtyInput.addEventListener('change', (e) => {
            const val = parseInt(e.target.value) || 1;
            updateItemData(item.id, 'quantity', val);
        });

        priceInput.addEventListener('change', (e) => {
            const val = parseFloat(e.target.value) || 0;
            updateItemData(item.id, 'price', val);
        });

        const delBtn = li.querySelector('.delete-btn');
        delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm('Apagar item?')) deleteItem(item.id);
        });

        return li;
    }

    function updateSummary() {
        const total = items.reduce((acc, item) => {
            return acc + (Number(item.price) * Number(item.quantity));
        }, 0);

        totalPriceLabel.textContent = total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

        const pendingCount = items.filter(i => !i.completed).length;
        itemsCountLabel.textContent = `${pendingCount} pendente(s)`;
    }

    // --- Utils ---
    function shareOnWhatsApp() {
        if (items.length === 0) return alert('Sua lista está vazia!');

        let text = "*🛒 Minha Lista de Compras*\n\n";

        const presentCategories = [...new Set(items.map(i => i.category))];
        const sortedCats = Object.keys(CATEGORIES).filter(c => presentCategories.includes(c));

        sortedCats.forEach(cat => {
            const catItems = items.filter(i => i.category === cat && !i.completed);

            if (catItems.length > 0) {
                text += `*${CATEGORIES[cat].label}*\n`;
                catItems.forEach(i => {
                    const priceVal = Number(i.price);
                    const qtyStr = i.quantity > 1 ? `${i.quantity}x ` : '';
                    const priceStr = priceVal > 0 ? ` (R$ ${(priceVal * i.quantity).toFixed(2)})` : '';
                    text += `- ${qtyStr}${i.name}${priceStr}\n`;
                });
                text += "\n";
            }
        });

        const total = items.reduce((acc, i) => !i.completed ? acc + (Number(i.price) * i.quantity) : acc, 0);
        if (total > 0) {
            text += `*💰 Preço Estimado: R$ ${total.toFixed(2)}*`;
        }

        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    }

    function toggleVoiceRecognition() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            alert('Voz não suportada neste navegador.');
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.lang = 'pt-BR';

        recognition.start();
        micBtn.classList.add('listening');

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            itemInput.value = transcript.replace(/^adicionar\s+/i, '');
            itemInput.focus();
        };

        recognition.onend = () => micBtn.classList.remove('listening');
    }

    function capitalize(s) {
        return s.charAt(0).toUpperCase() + s.slice(1);
    }

    function showConfigModal() {
        // Simple overlay to ask for keys
        const div = document.createElement('div');
        div.style.position = 'fixed';
        div.style.top = '0';
        div.style.left = '0';
        div.style.width = '100%';
        div.style.height = '100%';
        div.style.background = 'rgba(0,0,0,0.9)';
        div.style.zIndex = '9999';
        div.style.display = 'flex';
        div.style.flexDirection = 'column';
        div.style.alignItems = 'center';
        div.style.justifyContent = 'center';
        div.style.color = 'white';
        div.style.padding = '20px';
        div.style.gap = '10px';

        div.innerHTML = `
            <h2>Configuração do Supabase</h2>
            <p>Para ativar a sincronização na nuvem, preciso das suas chaves.</p>
            <input type="text" id="confUrl" placeholder="URL do Projeto (https://...supabase.co)" style="width: 100%; max-width: 400px; padding: 10px; color: black;">
            <input type="text" id="confKey" placeholder="Anon Key (eyJh...)" style="width: 100%; max-width: 400px; padding: 10px; color: black;">
            <button id="saveConf" style="padding: 10px 20px; background: #8B5CF6; color: white; border: none; border-radius: 8px; cursor: pointer;">Salvar e Recarregar</button>
            <p style="font-size: 0.8em; color: #aaa;">Essas chaves serão salvas apenas no app.js localmente.</p>
        `;

        document.body.appendChild(div);

        document.getElementById('saveConf').addEventListener('click', () => {
            const url = document.getElementById('confUrl').value.trim();
            const key = document.getElementById('confKey').value.trim();

            if (url && key) {
                // Here we can't save to file system from browser safely/easily without agent
                // So we'll alert the user to paste them in the file or (hack) save to localStorage just to init?
                // The task is to "Refactor app.js".
                alert("Por favor, abra o arquivo app.js no editor e cole as chaves nas linhas 3 e 4. Não consigo salvar o arquivo automaticamente pelo navegador.");
            }
        });
    }
});
