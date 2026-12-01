-- Migration: 20261117_add_organization_id_to_geral.sql
-- Adiciona suporte a multi-tenancy na tabela de serviços/atividades (geral)
-- Permite atividades globais matriz (organization_id IS NULL) e atividades customizadas por organização

-- 1. Adicionar coluna organization_id vinculada a organizations
ALTER TABLE public.geral 
ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;

-- 2. Criar índice para otimização de consultas por organização
CREATE INDEX IF NOT EXISTS idx_geral_organization_id ON public.geral(organization_id);

-- 3. Habilitar Row Level Security (RLS)
ALTER TABLE public.geral ENABLE ROW LEVEL SECURITY;

-- 4. Remover políticas prévias se existirem
DROP POLICY IF EXISTS "geral_select_policy" ON public.geral;
DROP POLICY IF EXISTS "geral_insert_policy" ON public.geral;
DROP POLICY IF EXISTS "geral_update_policy" ON public.geral;
DROP POLICY IF EXISTS "geral_delete_policy" ON public.geral;
DROP POLICY IF EXISTS "Allow all for authenticated users" ON public.geral;
DROP POLICY IF EXISTS "Public read access for active categories" ON public.geral;

-- 5. Política de Leitura (SELECT):
-- Super Admin vê tudo.
-- Usuário vê as atividades globais (organization_id IS NULL) OU as da sua organização.
CREATE POLICY "geral_select_policy" ON public.geral
FOR SELECT
USING (
    public.is_current_user_super_admin()
    OR organization_id IS NULL
    OR organization_id = public.get_current_user_org_id()
);

-- 6. Política de Inserção (INSERT):
-- Super Admin pode inserir qualquer atividade (global ou de qualquer empresa).
-- Gestor pode inserir apenas atividades vinculadas à sua própria organização.
CREATE POLICY "geral_insert_policy" ON public.geral
FOR INSERT
WITH CHECK (
    public.is_current_user_super_admin()
    OR (
        organization_id IS NOT NULL 
        AND organization_id = public.get_current_user_org_id()
    )
);

-- 7. Política de Atualização (UPDATE):
-- Super Admin pode atualizar qualquer atividade.
-- Gestor pode atualizar apenas atividades da sua própria organização.
CREATE POLICY "geral_update_policy" ON public.geral
FOR UPDATE
USING (
    public.is_current_user_super_admin()
    OR (
        organization_id IS NOT NULL 
        AND organization_id = public.get_current_user_org_id()
    )
)
WITH CHECK (
    public.is_current_user_super_admin()
    OR (
        organization_id IS NOT NULL 
        AND organization_id = public.get_current_user_org_id()
    )
);

-- 8. Política de Exclusão (DELETE):
-- Super Admin pode deletar qualquer atividade.
-- Gestor pode deletar apenas atividades da sua própria organização (nunca as globais).
CREATE POLICY "geral_delete_policy" ON public.geral
FOR DELETE
USING (
    public.is_current_user_super_admin()
    OR (
        organization_id IS NOT NULL 
        AND organization_id = public.get_current_user_org_id()
    )
);
