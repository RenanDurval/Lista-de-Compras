# Plano de Implementação - Lista de Compras v3.0 (Cloud Sync)

Vamos migrar do salvamento local para um banco de dados real na nuvem usando **Supabase**. Isso permitirá que o app sincronize em tempo real entre celulares e computadores diferentes.

## Pré-requisitos (Usuário)
Para que isso funcione, precisaremos conectar o app ao Supabase.
1. Você precisará criar um projeto gratuito no [Supabase.com](https://supabase.com).
2. Precisaremos da **URL do Projeto** e da **Chave Pública (Anon Key)**.

## Mudanças Propostas

### 1. Banco de Dados (Supabase)
Estrutura da tabela `items` que vamos criar:
- `id` (uuid, primary key)
- `name` (text)
- `category` (text)
- `quantity` (numeric)
- `price` (numeric)
- `completed` (boolean)
- `created_at` (timestamp)

### 2. Frontend
#### [MODIFY] [index.html](file:///home/user/Desktop/TESTE/index.html)
- Adicionar o script do cliente Supabase via CDN (`<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>`).

#### [MODIFY] [app.js](file:///home/user/Desktop/TESTE/app.js)
- **Substituir LocalStorage**:
    - Remover lógica de `localStorage.getItem/setItem`.
    - Implementar `supabase.from('items').select()` para carregar.
    - Implementar `supabase.from('items').insert()` para adicionar.
    - Implementar `supabase.from('items').update()` para alterar.
    - Implementar `supabase.from('items').delete()` para remover.
- **Sincronização em Tempo Real (Realtime)**:
    - Escutar mudanças no banco (`.on('postgres_changes')`) para atualizar a tela automaticamente quando outra pessoa mexer na lista.

## Plano de Verificação
1. Configurar variáveis de ambiente (URL e KEY) no código.
2. Abrir o app em duas abas (ou navegador e celular).
3.- [x] Adicionar biblioteca Supabase no HTML
    - [x] Criar arquivo SQL com a estrutura do banco
    - [x] Refatorar app.js para usar Supabase (CRUD + Realtime)

## Implementação v3.1 (Melhoria de Unidades)
### 1. Banco de Dados
- Criar coluna `measure_unit` na tabela `items` (default 'un').
- SQL: `alter table items add column measure_unit text default 'un';`

### 2. Frontend
#### [MODIFY] [index.html](file:///c:/Users/renan/Desktop/Lista%20de%20compras/index.html)
- Adicionar `<select id="unitInput">` ao lado do input de item.
- Opções: Un (unidade), Kg (quilo), L (litro), g (grama).

#### [MODIFY] [app.js](file:///c:/Users/renan/Desktop/Lista%20de%20compras/app.js)
- **Input**: Ler valor do `unitInput`.
- **Display**: Mostrar "2 Kg" em vez de apenas "2".
- **Regex**: Melhorar regex de voz para capturar "2 quilos de carne" -> qtd: 2, unit: kg.
- **Decimais**: Permitir `Input type="number"` aceitar step="0.001" para quantidades quebradas (ex: 0.5 kg).

---
**Pergunta**: Você já tem uma conta no Supabase ou quer que eu crie o código com "lugar para colocar as chaves" e te ensino a pegar?
Recomendo eu escrever o código já pronto para conectar, e você só cola as chaves.
