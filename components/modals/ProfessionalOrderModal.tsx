
import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { sendWhatsappText, sendWhatsappButtons, sendWhatsappOptionList } from '../../utils/whatsapp';
import { notifyProfessionalNewService, notifyProfessionalBudgetApproved } from '../../utils/whatsappNotifications';
import { getOrProvisionCity, lookupCepFromAddress } from '../../utils/cityHelper';
import {
    X, Save, Hash, Loader2, ThumbsUp, ThumbsDown,
    Play, CheckCircle2, Star, Camera, Copy, Check, Link2, MessageSquare, Printer, Send, AlertTriangle,
    Trash2, EyeOff, Eye
} from 'lucide-react';
import StatusSection from './StatusSection';
import PlanningSection from './PlanningSection';
import BudgetSection from './BudgetSection';
import ConsumerTab from './ConsumerTab';
import ProfessionalTab from './ProfessionalTab';
import PaymentInfoSection from './PaymentInfoSection';
import FlexibilitySection from './FlexibilitySection';
import { PrintOsModal } from './PrintOsModal';
import { OsPrintData } from '../../utils/osPrinter';
import { User, ChamadoExtended, Geral, City, getOriginBadgeConfig } from '../../types';

interface ProfessionalOrderModalProps {
    order: any;
    isOpen: boolean;
    onClose: () => void;
    onUpdate: () => Promise<void>;
    userRole: string;
    userUuid: string;
}

type ModalTab = 'status' | 'consumidor' | 'profissional';

const ProfessionalOrderModal: React.FC<ProfessionalOrderModalProps> = ({
    order,
    isOpen,
    onClose,
    onUpdate,
    userRole,
    userUuid
}) => {
    const [saving, setSaving] = useState(false);
    const [notifyingWa, setNotifyingWa] = useState(false);
    const [modalSubTab, setModalSubTab] = useState<ModalTab>('status');
    const [showBudgetForm, setShowBudgetForm] = useState(false);
    const [availableProfessionals, setAvailableProfessionals] = useState<User[]>([]);
    const [allServices, setAllServices] = useState<Geral[]>([]);
    const [allCities, setAllCities] = useState<City[]>([]);

    const [isProblemModalOpen, setIsProblemModalOpen] = useState(false);
    const [problemDesc, setProblemDesc] = useState('');
    const [problemPhotoUrl, setProblemPhotoUrl] = useState<string | null>(null);
    const [problemUploading, setProblemUploading] = useState(false);

    const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
    const [cancelInputCode, setCancelInputCode] = useState('');
    const [codeCopied, setCodeCopied] = useState(false);

    const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteInputCode, setDeleteInputCode] = useState('');

    const [formData, setFormData] = useState({
        atividade: 0 as number | string,
        cidade: 0 as number | string,
        clienteRua: '',
        clienteNumero: '',
        clienteBairro: '',
        clienteComplemento: '',
        clienteCep: '',
        profissionalUuid: '',
        status: '',
        orcamentoPreco: 0,
        orcamentoCusto: 0,
        orcamentoCustoVariavel: 0,
        orcamentoItensMateriais: [] as any[],
        orcamentoItensServicos: [] as any[],
        orcamentoDistanciaKm: 0,
        orcamentoCustoKmUnitario: 2.50,
        orcamentoCustoFerramentas: 0,
        orcamentoCustoSeguro: 0,
        orcamentoCustoOverhead: 0,
        orcamentoDetalhamentoCustos: {} as any,
        orcamentoDeslocamento: 0,
        orcamentoTaxaPlataforma: 0,
        orcamentoTaxaPagamento: 0,
        orcamentoHH: 0,
        orcamentoImposto: 0,
        orcamentoLucro: 0,
        orcamentoTipoPgto: 'Dinheiro',
        orcamentoParcelas: 1,
        orcamentoTipoPgtoSugerido: '',
        orcamentoParcelasSugerido: 1,
        orcamentoDescontoSugerido: 0,
        orcamentoJustificativaSugerido: '',
        orcamentoObs: '',
        orcamentoNotaFiscal: false,
        planejamentoDesc: '',
        planejamentoData: '',
        planejamentoRecursos: [] as string[],
        planejamentoPagamento: '',
        planejamentoVisita: '',
        planejamentoJustificativaData: '',
        fotoantes: [] as string[],
        fotodepois: [] as string[],
        agendaObs: '',
        motivo_recusa: '',
        relato_problema: '',
        solucao_problema: ''
    });

    const isProfessional = (userRole || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === 'profissional';
    const isGestor = userRole === 'gestor';
    const isPlanejista = userRole === 'planejista';
    const isOrcamentista = userRole === 'orcamentista';
    const isAdmin = ['gestor', 'planejista', 'orcamentista', 'admin'].includes(userRole);

    useEffect(() => {
        if (isOpen) {
            fetchServicesAndCities();
        }
    }, [isOpen]);

    const fetchServicesAndCities = async (specificCityId?: number | string) => {
        try {
            const cid = specificCityId ? (typeof specificCityId === 'string' ? parseInt(specificCityId) : specificCityId) : null;
            const promises: any[] = [
                supabase.from('geral').select('*').order('nome'),
                supabase.from('cidades').select('*').order('cidade').limit(2000)
            ];

            if (cid && !isNaN(cid) && cid > 0) {
                promises.push(supabase.from('cidades').select('*').eq('id', cid).maybeSingle());
            }

            const [servRes, cityRes, specificCityRes] = await Promise.all(promises);
            if (servRes.data) setAllServices(servRes.data);

            let combined = cityRes.data || [];
            if (specificCityRes?.data) {
                if (!combined.some((c: any) => c.id === specificCityRes.data.id)) {
                    combined = [specificCityRes.data, ...combined];
                }
            }
            setAllCities(combined.sort((a: any, b: any) => a.cidade.localeCompare(b.cidade)));
        } catch (err) {
            console.error('Erro ao buscar serviços/cidades:', err);
        }
    };

    const handleAtividadeCidadeChange = (newAtividade?: number | string, newCidade?: number | string) => {
        const ativ = newAtividade !== undefined ? newAtividade : formData.atividade;
        const cid = newCidade !== undefined ? newCidade : formData.cidade;
        setFormData(prev => ({
            ...prev,
            atividade: ativ,
            cidade: cid
        }));
        fetchProfessionals(ativ, cid);
    };

    const normalizeStr = (str: string) =>
        str ? str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() : "";

    const fetchCepData = async (cepValue: string, currentAtividade?: number | string) => {
        const cleanCep = cepValue ? cepValue.replace(/\D/g, '') : '';
        if (cleanCep.length !== 8) return;

        try {
            const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
            const data = await response.json();
            if (!data.erro && data.localidade) {
                const foundCity = await getOrProvisionCity(data.localidade, data.uf);

                if (foundCity) {
                    setAllCities(prev => {
                        if (!prev.some(c => c.id === foundCity.id)) {
                            return [...prev, foundCity].sort((a, b) => a.cidade.localeCompare(b.cidade));
                        }
                        return prev;
                    });

                    setFormData(prev => ({
                        ...prev,
                        cidade: foundCity.id,
                        clienteRua: data.logradouro || prev.clienteRua,
                        clienteBairro: data.bairro || prev.clienteBairro
                    }));

                    const ativ = currentAtividade !== undefined ? currentAtividade : formData.atividade;
                    fetchProfessionals(ativ, foundCity.id);
                } else {
                    setFormData(prev => ({
                        ...prev,
                        clienteRua: data.logradouro || prev.clienteRua,
                        clienteBairro: data.bairro || prev.clienteBairro
                    }));
                }
            }
        } catch (err) {
            console.error("Erro ao buscar CEP:", err);
        }
    };

    const ensureCityInList = async (cityId: number | string) => {
        if (!cityId) return;
        const idNum = typeof cityId === 'string' ? parseInt(cityId) : cityId;
        if (isNaN(idNum) || idNum <= 0) return;

        const { data: dbCity } = await supabase.from('cidades').select('*').eq('id', idNum).maybeSingle();
        if (dbCity) {
            setAllCities(prev => {
                if (!prev.some(c => c.id === dbCity.id)) {
                    return [...prev, dbCity].sort((a, b) => a.cidade.localeCompare(b.cidade));
                }
                return prev;
            });
        }
    };

    useEffect(() => {
        if (order && isOpen) {
            const clientUser = order.clienteData || order.chaveData?.clienteData;
            const atividadeId = order.atividade || order.chaveData?.atividade;
            const cidadeId = order.cidade || order.chaveData?.cidade || clientUser?.cidade;
            const ticketId = order.chaveData?.id || order.chave || order.id;

            fetchServicesAndCities(cidadeId);

            if (cidadeId) {
                ensureCityInList(cidadeId);
            }

            // Se a OS não veio com planejamento carregado no objeto, busca diretamente do banco
            const hasPlan = !!(order.planejamentoData || (Array.isArray(order.planejamento) && order.planejamento.length > 0));
            if (!hasPlan && ticketId) {
                supabase.from('planejamento').select('*').eq('chave', ticketId).order('created_at', { ascending: false }).then(({ data: dbPlans }) => {
                    const mergedOrder = {
                        ...order,
                        planejamento: dbPlans || []
                    };
                    initializeForm(mergedOrder);
                });
            } else {
                initializeForm(order);
            }

            if (isGestor || isPlanejista) {
                fetchProfessionals(atividadeId, cidadeId);
            }
        }
    }, [order, isOpen]);

    useEffect(() => {
        if (['aprovado', 'executando', 'concluido'].includes(formData.status)) return;
        const custoFixo = parseFloat(formData.orcamentoCusto?.toString()) || 0;
        const custoVariavel = parseFloat(formData.orcamentoCustoVariavel?.toString()) || 0;
        const hh = parseFloat(formData.orcamentoHH?.toString()) || 0;
        const deslocamento = parseFloat(formData.orcamentoDeslocamento?.toString()) || 0;
        const taxaPlataforma = parseFloat(formData.orcamentoTaxaPlataforma?.toString()) || 0;
        const taxaPagamento = parseFloat(formData.orcamentoTaxaPagamento?.toString()) || 0;
        const lucro = parseFloat(formData.orcamentoLucro?.toString()) || 0;
        const impostoPercent = parseFloat(formData.orcamentoImposto?.toString()) || 0;

        const subtotal = custoFixo + custoVariavel + hh + deslocamento + taxaPlataforma + taxaPagamento + lucro;
        const impostoValor = subtotal * (impostoPercent / 100);
        const total = parseFloat((subtotal + impostoValor).toFixed(2));

        if (Math.abs(total - formData.orcamentoPreco) > 0.01) {
            setFormData(prev => ({ ...prev, orcamentoPreco: total }));
        }
    }, [
        formData.orcamentoCusto,
        formData.orcamentoCustoVariavel,
        formData.orcamentoHH,
        formData.orcamentoDeslocamento,
        formData.orcamentoTaxaPlataforma,
        formData.orcamentoTaxaPagamento,
        formData.orcamentoLucro,
        formData.orcamentoImposto
    ]);

    const toLocalISOString = (s: string) => {
        const date = new Date(s);
        const tzOffset = date.getTimezoneOffset() * 60000;
        return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
    };

    const extractMetadata = (desc: string | undefined | null, marker: string) => {
        if (!desc) return null;
        if (desc.includes(marker)) {
            const parts = desc.split(marker);
            if (parts.length > 1) {
                const line = parts[1].split('\n')[0]?.trim();
                return line || null;
            }
        }
        return null;
    };

    const extractInstallments = (desc: string | undefined | null) => {
        const val = extractMetadata(desc, "[PARCELAMENTO DESEJADO]:");
        if (!val) return 1;
        const num = parseInt(val.replace(/\D/g, ''));
        return isNaN(num) ? 1 : num;
    };

    const extractFlexibility = (desc: string | undefined | null) => extractMetadata(desc, "[FLEXIBILIDADE DE AGENDA]:");

    const initializeForm = (ticket: any) => {
        const budget = ticket.orcamentoData || ticket.orcamentos?.[0];
        const plan = ticket.planejamentoData || ticket.planejamento?.[0];
        const status = (ticket.status || ticket.chaveData?.status || 'pendente').toLowerCase();

        const shouldShowBudget = (isGestor && status !== 'pendente') || isOrcamentista || (!!(ticket.orcamentos?.length || ticket.orcamentoData) && !isProfessional && !isPlanejista);
        setShowBudgetForm(shouldShowBudget);

        const consumerRequestedDate = plan?.execucao ? toLocalISOString(plan.execucao) : '';
        const initialVisita = plan?.visita ? toLocalISOString(plan.visita) : consumerRequestedDate;
        const consumerInstallments = extractInstallments(plan?.descricao);

        // Normalize professional identification
        let profUuid = '';
        if (ticket.profissional) {
            profUuid = typeof ticket.profissional === 'string' ? ticket.profissional : (ticket.profissional as any).uuid;
        } else if (ticket.chaveData?.profissional) {
            profUuid = typeof ticket.chaveData.profissional === 'string' ? ticket.chaveData.profissional : (ticket.chaveData.profissional as any).uuid;
        }

        const clientUser = ticket.clienteData || ticket.chaveData?.clienteData;
        const atividadeId = ticket.atividade || ticket.chaveData?.atividade || 0;
        const cidadeId = ticket.cidade || ticket.chaveData?.cidade || clientUser?.cidade || 0;
        const clientCep = clientUser?.cep || '';

        const isOriginatedFromCanceled = !!(ticket.chave_vinculada_codigo || ticket.chaveData?.chave_vinculada_codigo);
        const relato = ticket.relato_problema || ticket.chaveData?.relato_problema;
        const effectiveDesc = isOriginatedFromCanceled && relato ? relato : (plan?.descricao || '');

        const customRua = extractMetadata(plan?.descricao, '[RUA]:');
        const customNumero = extractMetadata(plan?.descricao, '[NUMERO]:');
        const customBairro = extractMetadata(plan?.descricao, '[BAIRRO]:');
        const customComplemento = extractMetadata(plan?.descricao, '[COMPLEMENTO]:');
        const customCep = extractMetadata(plan?.descricao, '[CEP]:');
        const customCidade = extractMetadata(plan?.descricao, '[CIDADE]:');
        const customEnderecoCompleto = extractMetadata(plan?.descricao, '[ENDEREÇO DO SERVIÇO]:');

        const hasCustomAddress = Boolean(customRua || customNumero || customBairro || customCep || customEnderecoCompleto);

        const finalRua = customRua || (hasCustomAddress ? '' : (clientUser?.rua || ''));
        const finalNumero = customNumero || (hasCustomAddress ? '' : (clientUser?.numero || ''));
        const finalBairro = customBairro || (hasCustomAddress ? '' : (clientUser?.bairro || ''));
        const finalComplemento = customComplemento || (hasCustomAddress ? '' : (clientUser?.complemento || ''));
        const finalCep = customCep || (hasCustomAddress ? '' : (clientCep || ''));

        setFormData({
            atividade: atividadeId,
            cidade: cidadeId,
            clienteRua: finalRua,
            clienteNumero: finalNumero,
            clienteBairro: finalBairro,
            clienteComplemento: finalComplemento,
            clienteCep: finalCep,
            profissionalUuid: profUuid,
            status: status,
            orcamentoPreco: budget?.preco || 0,
            orcamentoCusto: budget?.custofixo || 0,
            orcamentoCustoVariavel: budget?.custo_variavel || 0,
            orcamentoItensMateriais: Array.isArray(budget?.itens_materiais) ? budget.itens_materiais : [],
            orcamentoItensServicos: Array.isArray(budget?.itens_servicos) ? budget.itens_servicos : [],
            orcamentoDistanciaKm: budget?.distancia_km || 0,
            orcamentoCustoKmUnitario: budget?.custo_km_unitario || 2.50,
            orcamentoCustoFerramentas: budget?.custo_ferramentas || 0,
            orcamentoCustoSeguro: budget?.custo_seguro || 0,
            orcamentoCustoOverhead: budget?.custo_overhead || 0,
            orcamentoDetalhamentoCustos: budget?.detalhamento_custos || {},
            orcamentoDeslocamento: budget?.custo_deslocamento || 0,
            orcamentoTaxaPlataforma: budget?.taxa_plataforma || 0,
            orcamentoTaxaPagamento: budget?.taxa_pagamento || 0,
            orcamentoHH: budget?.hh || 0,
            orcamentoImposto: budget?.imposto || 0,
            orcamentoLucro: budget?.lucro || 0,
            orcamentoTipoPgto: budget?.tipopagmto || plan?.pagamento || 'Dinheiro',
            orcamentoParcelas: budget?.parcelas || consumerInstallments,
            orcamentoTipoPgtoSugerido: budget?.tipopagmto_sugerido || '',
            orcamentoParcelasSugerido: budget?.parcelas_sugerido || 1,
            orcamentoDescontoSugerido: budget?.desconto_sugerido || 0,
            orcamentoJustificativaSugerido: budget?.justificativa_sugerido || '',
            orcamentoObs: budget?.observacaocliente || '',
            orcamentoNotaFiscal: budget?.notafiscal || false,
            planejamentoDesc: effectiveDesc,
            planejamentoData: consumerRequestedDate,
            planejamentoRecursos: plan?.recursos || [],
            planejamentoPagamento: plan?.pagamento || 'Dinheiro',
            planejamentoVisita: initialVisita,
            planejamentoJustificativaData: plan?.justificativa_data_diferente || '',
            fotoantes: ticket.fotoantes || ticket.chaveData?.fotoantes || [],
            fotodepois: ticket.fotodepois || ticket.chaveData?.fotodepois || [],
            agendaObs: ticket.agendaObs || ticket.agenda?.[0]?.observacoes || ticket.observacoes || '',
            motivo_recusa: ticket.motivo_recusa || ticket.chaveData?.motivo_recusa || '',
            relato_problema: ticket.relato_problema || ticket.chaveData?.relato_problema || '',
            solucao_problema: ticket.solucao_problema || ticket.chaveData?.solucao_problema || '',
            foto_problema: ticket.foto_problema || ticket.chaveData?.foto_problema || null
        });

        // Se o CEP não foi informado diretamente, tenta descobri-lo automaticamente pela Rua e Cidade
        if (!finalCep && finalRua && (cidadeId || customCidade)) {
            const cityResolvedName = customCidade || allCities.find(c => String(c.id) === String(cidadeId))?.cidade || '';
            if (cityResolvedName) {
                lookupCepFromAddress(cityResolvedName, 'MG', finalRua).then(autoCep => {
                    if (autoCep) {
                        setFormData(prev => ({ ...prev, clienteCep: autoCep }));
                    }
                });
            } else if (cidadeId) {
                supabase.from('cidades').select('cidade').eq('id', cidadeId).maybeSingle().then(({ data: cData }) => {
                    if (cData?.cidade) {
                        lookupCepFromAddress(cData.cidade, 'MG', finalRua).then(autoCep => {
                            if (autoCep) {
                                setFormData(prev => ({ ...prev, clienteCep: autoCep }));
                            }
                        });
                    }
                });
            }
        }
    };

    const fetchProfessionals = async (atividadeId?: number | string, cidadeId?: number | string) => {
        try {
            let query = supabase.from('users').select('*').ilike('tipo', 'profissional').eq('ativo', true);

            // Multi-tenant: filtra operadores da organização do chamado, se houver
            const targetOrgId = normalizedItem.organization_id || order?.organization_id;
            if (targetOrgId) {
                query = query.eq('organization_id', targetOrgId);
            }

            if (atividadeId) {
                const id = typeof atividadeId === 'string' ? parseInt(atividadeId) : atividadeId;
                if (!isNaN(id)) {
                    query = query.contains('atividade', [id]);
                }
            }

            if (cidadeId) {
                const cid = typeof cidadeId === 'string' ? parseInt(cidadeId) : cidadeId;
                if (!isNaN(cid)) {
                    query = query.eq('cidade', cid);
                }
            }

            const { data } = await query.order('nome');
            if (data && data.length > 0) {
                setAvailableProfessionals(data);
            } else if (targetOrgId) {
                // Fallback: busca todos os operadores daquela organização
                const { data: allOrgProfs } = await supabase
                    .from('users')
                    .select('*')
                    .ilike('tipo', 'profissional')
                    .eq('ativo', true)
                    .eq('organization_id', targetOrgId)
                    .order('nome');
                if (allOrgProfs) setAvailableProfessionals(allOrgProfs);
            } else {
                if (data) setAvailableProfessionals(data);
            }
        } catch (error) {
            console.error('Erro ao buscar profissionais:', error);
        }
    };

    const isMediaVideo = (url: string) => {
        if (!url) return false;
        const cleanPath = url.split('?')[0].toLowerCase();
        const videoExtensions = ['.mp4', '.mov', '.webm', '.quicktime', '.m4v', '.3gp', '.mkv'];
        return videoExtensions.some(ext => cleanPath.endsWith(ext)) || url.toLowerCase().includes('video');
    };

    const extractOriginalDesc = (desc: string | undefined | null) => {
        if (!desc) return "";
        const marker = '\n\n[';
        const index = desc.indexOf(marker);
        return index !== -1 ? desc.substring(0, index).trim() : desc.trim();
    };

    const sendBudgetButtons = async (phone: string, data: any, ticketId: string) => {
        const precoStr = data.orcamentoPreco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

        let paymentInfo = `Forma de Pagamento: ${data.orcamentoTipoPgto || 'Dinheiro'}`;
        let hasSuggested = false;
        let suggestedVal = data.orcamentoPreco;
        let suggestedMethod = data.orcamentoTipoPgto;

        if (data.orcamentoTipoPgtoSugerido) {
            paymentInfo = `Forma de Pagamento Sugerida: ${data.orcamentoTipoPgtoSugerido}`;
            suggestedMethod = data.orcamentoTipoPgtoSugerido;
            if (data.orcamentoTipoPgtoSugerido !== data.orcamentoTipoPgto) hasSuggested = true;
        }

        let descText = "";
        if (data.orcamentoDescontoSugerido > 0) {
            hasSuggested = true;
            const pct = data.orcamentoDescontoSugerido;
            const discountAmount = data.orcamentoPreco * (pct / 100);
            suggestedVal = data.orcamentoPreco - discountAmount;
            const val = suggestedVal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
            descText = `\nDesconto Sugerido: ${pct}%\nValor Atualizado: ${val}`;
        }

        let justText = "";
        if (data.orcamentoJustificativaSugerido) {
            justText = `\nJustificativa da Sugestão: ${data.orcamentoJustificativaSugerido}`;
        }

        const text = `Seu orçamento está pronto!\n\nValor Original: ${precoStr}\n${paymentInfo}${descText}${justText}\n\nVocê aceita o orçamento?`;

        const getButtonText = (method: string, val: number) => {
            let abbrev = (method || '').replace('Cartão de ', '').replace('Dinheiro', 'Dinh');
            if (abbrev.length > 7) abbrev = abbrev.substring(0, 7);
            const valStr = val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            let btn = `${abbrev}(${valStr})`;
            if (btn.length > 20) btn = `${abbrev.substring(0, 3)}(${valStr})`;
            return btn.substring(0, 20);
        };

        const buttons = [];
        if (hasSuggested) {
            buttons.push({ id: `ACEITAR_SUG_${ticketId}`, label: getButtonText(suggestedMethod, suggestedVal) });
            buttons.push({ id: `ACEITAR_ORIG_${ticketId}`, label: getButtonText(data.orcamentoTipoPgto, data.orcamentoPreco) });
        } else {
            buttons.push({ id: `ACEITAR_ORIG_${ticketId}`, label: getButtonText(data.orcamentoTipoPgto, data.orcamentoPreco) });
        }
        buttons.push({ id: `RECUSAR_${ticketId}`, label: "Recusar" });

        await sendWhatsappButtons(
            phone,
            text,
            "Orçamento - UaiFix",
            "Responda nos botões abaixo",
            buttons
        );
    };

    const handleAccept = async () => {
        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            await supabase.from('chaves').update({ status: 'aguardando_aprovacao' }).eq('id', ticketId);

            const clientPhone = normalizedItem.clienteData?.whatsapp;
            if (clientPhone) {
                await sendBudgetButtons(clientPhone, formData, ticketId);
            }

            await onUpdate();
            onClose();
            alert('Tarefa aceita com sucesso! Aguardando aprovação do cliente.');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleReject = async () => {
        const reason = prompt("Por favor, informe o motivo da recusa:");
        if (reason === null) return;

        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            await supabase.from('chaves').update({
                status: 'pendente',
                motivo_recusa: reason
            }).eq('id', ticketId);
            await onUpdate();
            onClose();
            alert('Tarefa recusada. O gestor será notificado para reatribuição.');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleStartExecution = async () => {
        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            await supabase.from('chaves').update({ status: 'executando' }).eq('id', ticketId);

            const clientPhone = normalizedItem?.clienteData?.whatsapp;
            if (clientPhone) {
                const msg = `O profissional responsável pelo seu chamado acaba de iniciar a execução do serviço! 🚀\n\nQualquer dúvida, estamos à disposição.`;
                await sendWhatsappText(clientPhone, msg);
            }

            await onUpdate();
            onClose();
            alert('Execução iniciada com sucesso!');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleFinishTask = async () => {
        if (formData.fotoantes.length === 0) {
            alert('É obrigatório inserir pelo menos uma foto de ANTES.');
            return;
        }
        if (formData.fotodepois.length === 0) {
            alert('É obrigatório inserir pelo menos uma foto de DEPOIS.');
            return;
        }
        if (!formData.agendaObs || formData.agendaObs.trim().length < 5) {
            alert('É obrigatório preencher as observações da tarefa na aba Profissional.');
            return;
        }

        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            const updatesChave: any = {
                status: 'aguardando_gestor',
                fotoantes: formData.fotoantes,
                fotodepois: formData.fotodepois
            };

            await supabase.from('chaves').update(updatesChave).eq('id', ticketId);

            const agendaId = order.agenda?.[0]?.id || (order.execucao ? order.id : null);

            if (agendaId) {
                await supabase.from('agenda').update({ observacoes: formData.agendaObs }).eq('id', agendaId);
            } else {
                // If opening from Calendar and no agenda found in order
                const { data: agendaRecords } = await supabase.from('agenda').select('id').eq('chave', ticketId);
                if (agendaRecords && agendaRecords.length > 0) {
                    await supabase.from('agenda').update({ observacoes: formData.agendaObs }).eq('id', agendaRecords[0].id);
                } else {
                    await supabase.from('agenda').insert({
                        chave: ticketId,
                        cliente: order.cliente || order.clienteData?.uuid,
                        profissional: userUuid,
                        observacoes: formData.agendaObs,
                        execucao: new Date().toISOString()
                    });
                }
            }

            // WhatsApp Notification for Conclusion
            const clientPhone = normalizedItem.clienteData?.whatsapp;
            const isWhatsappOS = normalizedItem.planejamento?.some((p: any) => p.descricao?.includes('WHATSAPP'));

            if (clientPhone) {
                if (isWhatsappOS) {
                    const title = `Serviço Concluído! ✅`;
                    const text = `Como você avalia o serviço prestado pelo nosso profissional?\n\nSua opinião é muito importante para mantermos a qualidade do nosso atendimento!`;
                    const btnLabel = "Avaliar Serviço";
                    const options = [
                        { id: `AVALIAR_5_${ticketId}`, title: "5 Estrelas", description: "Excelente" },
                        { id: `AVALIAR_4_${ticketId}`, title: "4 Estrelas", description: "Muito Bom" },
                        { id: `AVALIAR_3_${ticketId}`, title: "3 Estrelas", description: "Bom" },
                        { id: `AVALIAR_2_${ticketId}`, title: "2 Estrelas", description: "Ruim" },
                        { id: `AVALIAR_1_${ticketId}`, title: "1 Estrela", description: "Péssimo" },
                        { id: `AVALIAR_0_${ticketId}`, title: "0 Estrelas", description: "Inaceitável" }
                    ];
                    await sendWhatsappOptionList(clientPhone, text, title, btnLabel, options);
                } else {
                    const msg = `Seu serviço foi concluído com sucesso! ✅\n\nGostaríamos muito de saber como foi sua experiência. Por favor, acesse a plataforma UaiFix para avaliar o serviço prestado pelo profissional.\n\nSua opinião é muito importante para mantermos a qualidade do nosso atendimento!`;
                    await sendWhatsappText(clientPhone, msg);
                }
            }

            await onUpdate();
            onClose();
            alert('Tarefa concluída com sucesso!');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleRelatarProblema = async () => {
        const relato = prompt("Descreva o problema encontrado:");
        if (!relato || relato.trim() === '') return;

        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            await supabase.from('chaves').update({
                status: 'erro',
                relato_problema: relato.trim()
            }).eq('id', ticketId);

            await onUpdate();
            onClose();
            alert('Problema relatado com sucesso! O status foi alterado para ERRO!');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleFileUploadProblem = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length) return;
        const file = e.target.files[0];

        if (file.size > 50 * 1024 * 1024) {
            alert('O arquivo é maior que 50MB.');
            return;
        }

        setProblemUploading(true);
        try {
            const fileExt = file.name.split('.').pop()?.toLowerCase() || 'bin';
            const ticketId = order.chaveData?.chaveunica || order.chaveunica || 'ticket';
            const path = `problemas/${ticketId}_problema_${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage.from('imagens').upload(path, file, {
                contentType: file.type || undefined
            });

            if (uploadError) throw uploadError;

            const { data } = supabase.storage.from('imagens').getPublicUrl(path);
            setProblemPhotoUrl(data.publicUrl);
        } catch (error: any) {
            console.error('Erro no upload da foto do problema:', error);
            alert(`Erro ao carregar arquivo: ${error.message}`);
        } finally {
            setProblemUploading(false);
        }
    };

    const handleProfessionalRelatarProblema = async () => {
        if (!problemDesc || problemDesc.trim().length < 5) {
            alert("A descrição do problema é obrigatória e deve ter pelo menos 5 caracteres.");
            return;
        }

        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            const updates: any = {
                status: 'erro',
                relato_problema: problemDesc.trim()
            };
            if (problemPhotoUrl) {
                updates.foto_problema = problemPhotoUrl;
            }

            const { data, error: updateError } = await supabase.from('chaves').update(updates).eq('id', ticketId).select();
            if (updateError) throw updateError;
            if (!data || data.length === 0) {
                throw new Error("Falha ao atualizar: Você pode não ter permissão (RLS) ou o chamado não existe.");
            }

            // Atualiza o estado local para a UI refletir a mudança imediatamente
            setFormData(prev => ({
                ...prev,
                status: 'erro',
                relato_problema: problemDesc.trim(),
                foto_problema: problemPhotoUrl || prev.foto_problema
            }));

            // Enviar notificação WhatsApp para o Cliente
            const clientPhone = normalizedItem?.clienteData?.whatsapp;
            const serviceName = normalizedItem?.geral?.nome || 'Serviço';
            const ticketCode = normalizedItem?.chaveunica || ticketId;

            if (clientPhone) {
                const msgCliente = `Olá! Notificamos que ocorreu um imprevisto durante a execução do seu serviço (${serviceName} - #${ticketCode}). ⚠️\n\nNossa equipe de gestão já foi comunicada imediatamente e entrará em contato para alinhar os próximos passos e resolver a situação o mais rápido possível.`;
                await sendWhatsappText(clientPhone, msgCliente);
            }

            // Enviar notificação WhatsApp para o Gestor Responsável
            try {
                let gestorUuid = order.gestor_responsavel || order.chaveData?.gestor_responsavel;

                if (!gestorUuid) {
                    const { data: freshChave } = await supabase
                        .from('chaves')
                        .select('gestor_responsavel')
                        .eq('id', ticketId)
                        .maybeSingle();
                    if (freshChave?.gestor_responsavel) {
                        gestorUuid = freshChave.gestor_responsavel;
                    }
                }

                let targetGestor: { whatsapp?: string; nome?: string } | null = null;

                if (gestorUuid) {
                    const { data: gUser } = await supabase
                        .from('users')
                        .select('whatsapp, nome')
                        .eq('uuid', gestorUuid)
                        .maybeSingle();
                    if (gUser && gUser.whatsapp) {
                        targetGestor = gUser;
                    }
                }

                // Fallback: se ainda não houver gestor responsável vinculado, busca o primeiro gestor cadastrado
                if (!targetGestor) {
                    const { data: gestores } = await supabase
                        .from('users')
                        .select('whatsapp, nome')
                        .eq('tipo', 'gestor')
                        .limit(1);
                    if (gestores && gestores.length > 0 && gestores[0].whatsapp) {
                        targetGestor = gestores[0];
                    }
                }

                if (targetGestor?.whatsapp) {
                    const profName = normalizedItem?.profissionalData?.nome || 'Profissional';
                    const msgGestor = `🚨 *ALERTA DE PROBLEMA EM SERVIÇO* 🚨\n\n` +
                        `*Chamado:* #${ticketCode} - ${serviceName}\n` +
                        `*Profissional:* ${profName}\n` +
                        `*Relato do Problema:* "${problemDesc.trim()}"\n\n` +
                        `Acesse a plataforma UaiFix para verificar os detalhes e adotar a solução.`;

                    await sendWhatsappText(targetGestor.whatsapp, msgGestor);
                }
            } catch (gErr) {
                console.error("Erro ao notificar gestor responsável via WhatsApp:", gErr);
            }

            await onUpdate();
            onClose();
            setIsProblemModalOpen(false);
            setProblemDesc('');
            setProblemPhotoUrl(null);
            alert('Problema relatado com sucesso! O status foi alterado para ERRO!');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleCopyCode = () => {
        const targetCode = normalizedItem?.chaveunica || order.chaveunica || '';
        if (targetCode) {
            navigator.clipboard.writeText(targetCode);
            setCodeCopied(true);
            setTimeout(() => setCodeCopied(false), 2000);
        }
    };

    const handleGestorCancelService = async () => {
        const ticketId = order.chaveData?.id || order.chave || order.id;
        const targetCode = (normalizedItem?.chaveunica || order.chaveunica || '').trim().toUpperCase();
        if (cancelInputCode.trim().toUpperCase() !== targetCode) {
            alert("O código único inserido é incorreto.");
            return;
        }

        setSaving(true);
        try {
            const updates: any = { status: 'cancelado' };

            const currentGestor = order.gestor_responsavel || order.chaveData?.gestor_responsavel;
            if (isGestor && userUuid && !currentGestor) {
                updates.gestor_responsavel = userUuid;
            }

            const { data, error: updateError } = await supabase.from('chaves').update(updates).eq('id', ticketId).select();
            if (updateError) throw updateError;

            // Enviar notificação WhatsApp para o Cliente informando sobre o cancelamento
            const clientPhone = normalizedItem?.clienteData?.whatsapp;
            const serviceName = normalizedItem?.geral?.nome || 'Serviço';
            if (clientPhone) {
                const msgCliente = `Olá! Informamos que o seu chamado (${serviceName} - #${targetCode}) foi cancelado pelo gestor. Se precisar de ajuda ou tiver dúvidas, estamos à disposição!`;
                await sendWhatsappText(clientPhone, msgCliente);
            }

            await onUpdate();
            setIsCancelModalOpen(false);
            setCancelInputCode('');
            onClose();
            alert('Serviço cancelado com sucesso!');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleGestorOpenLinkedService = async () => {
        const ticketId = order.chaveData?.id || order.chave || order.id;
        const targetCode = (normalizedItem?.chaveunica || order.chaveunica || '').trim().toUpperCase();
        if (cancelInputCode.trim().toUpperCase() !== targetCode) {
            alert("O código único inserido é incorreto.");
            return;
        }

        setSaving(true);
        try {
            const newUniqueKey = Math.random().toString(36).substring(2, 10).toUpperCase();
            const currentGestorUuid = userUuid || order.gestor_responsavel || order.chaveData?.gestor_responsavel || null;

            const oldPlan = normalizedItem.planejamento?.[0] || order.planejamentoData || order.planejamento?.[0];
            const oldRelato = normalizedItem.relato_problema || order.relato_problema;
            const oldFotoProblema = normalizedItem.foto_problema || order.foto_problema;

            const newDesc = oldRelato ? oldRelato : (oldPlan?.descricao || '');
            const newImagemPedido = oldFotoProblema || oldPlan?.imagem_pedido || null;

            // 1. Criar a nova Chave (OS) pre-preenchida e vinculada
            const { data: newChaveData, error: newChaveError } = await supabase
                .from('chaves')
                .insert({
                    cliente: normalizedItem.cliente || order.cliente,
                    atividade: normalizedItem.atividade || order.atividade,
                    cidade: normalizedItem.cidade || order.cidade,
                    gestor_responsavel: currentGestorUuid,
                    status: 'pendente',
                    chaveunica: newUniqueKey,
                    relato_problema: oldRelato || null,
                    foto_problema: oldFotoProblema || null,
                    fotoantes: [],
                    fotodepois: [],
                    whatsapp_chat_id: normalizedItem.whatsapp_chat_id || order.whatsapp_chat_id || null,
                    whatsapp_lead_cpf: normalizedItem.whatsapp_lead_cpf || order.whatsapp_lead_cpf || null,
                    chave_vinculada_id: ticketId,
                    chave_vinculada_codigo: targetCode
                })
                .select()
                .single();

            if (newChaveError) throw newChaveError;

            // 2. Copiar dados de planejamento da OS antiga para a nova OS
            await supabase.from('planejamento').insert({
                chave: newChaveData.id,
                descricao: newDesc,
                imagem_pedido: newImagemPedido,
                audio_pedido: oldPlan?.audio_pedido || null,
                recursos: oldPlan?.recursos || [],
                pagamento: oldPlan?.pagamento || 'Dinheiro',
                execucao: oldPlan?.execucao || null,
                visita: oldPlan?.visita || null,
                justificativa_data_diferente: oldPlan?.justificativa_data_diferente || null,
                ativo: true
            });

            // 3. Atualizar a OS antiga para 'cancelado' e vincular à nova OS
            const oldUpdates: any = {
                status: 'cancelado',
                chave_vinculada_id: newChaveData.id,
                chave_vinculada_codigo: newUniqueKey
            };
            if (isGestor && userUuid && (!order.gestor_responsavel && !order.chaveData?.gestor_responsavel)) {
                oldUpdates.gestor_responsavel = userUuid;
            }

            const { error: oldUpdateError } = await supabase
                .from('chaves')
                .update(oldUpdates)
                .eq('id', ticketId);

            if (oldUpdateError) throw oldUpdateError;

            // 4. Enviar mensagem via WhatsApp para o cliente
            const clientPhone = normalizedItem?.clienteData?.whatsapp;
            const serviceName = normalizedItem?.geral?.nome || 'Serviço';
            if (clientPhone) {
                const msgCliente = `Olá! Notificamos que o seu chamado #${targetCode} (${serviceName}) foi cancelado pelo gestor. Abrimos um novo chamado vinculado (#${newUniqueKey}) para dar continuidade ao serviço desde a etapa de planejamento. Em breve você receberá novos detalhes!`;
                await sendWhatsappText(clientPhone, msgCliente);
            }

            await onUpdate();
            setIsCancelModalOpen(false);
            setCancelInputCode('');
            onClose();
            alert(`Serviço #${targetCode} cancelado e novo serviço vinculado #${newUniqueKey} aberto com sucesso!`);
        } catch (error: any) {
            alert(`Erro ao abrir serviço vinculado: ${error.message}`);
        } finally {
            setSaving(false);
        }
    };

    const handleGestorFinalize = async (actionType: 'concluido' | 'concluido_from_erro') => {
        if (actionType === 'concluido_from_erro' && (!formData.solucao_problema || formData.solucao_problema.trim().length < 5)) {
            alert("É obrigatório preencher a solução do problema antes de concluir.");
            return;
        }

        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            const updates: any = { status: 'concluido' };
            if (actionType === 'concluido_from_erro') {
                updates.solucao_problema = formData.solucao_problema.trim();
            }

            const currentGestor = order.gestor_responsavel || order.chaveData?.gestor_responsavel;
            if (isGestor && userUuid && !currentGestor) {
                updates.gestor_responsavel = userUuid;
            }

            await supabase.from('chaves').update(updates).eq('id', ticketId);

            // Enviar notificação de conclusão para o cliente
            const clientPhone = normalizedItem.clienteData?.whatsapp;
            const isWhatsappOS = normalizedItem.planejamento?.some((p: any) => p.descricao?.includes('WHATSAPP'));

            if (clientPhone) {
                if (isWhatsappOS) {
                    const title = `Serviço Concluído! ✅`;
                    const text = `Como você avalia o serviço prestado pelo nosso profissional?\n\nSua opinião é muito importante para mantermos a qualidade do nosso atendimento!`;
                    const btnLabel = "Avaliar Serviço";
                    const options = [
                        { id: `AVALIAR_5_${ticketId}`, title: "5 Estrelas", description: "Excelente" },
                        { id: `AVALIAR_4_${ticketId}`, title: "4 Estrelas", description: "Muito Bom" },
                        { id: `AVALIAR_3_${ticketId}`, title: "3 Estrelas", description: "Bom" },
                        { id: `AVALIAR_2_${ticketId}`, title: "2 Estrelas", description: "Ruim" },
                        { id: `AVALIAR_1_${ticketId}`, title: "1 Estrela", description: "Péssimo" },
                        { id: `AVALIAR_0_${ticketId}`, title: "0 Estrelas", description: "Inaceitável" }
                    ];
                    await sendWhatsappOptionList(clientPhone, text, title, btnLabel, options);
                } else {
                    const msg = `Seu serviço foi concluído com sucesso! ✅\n\nGostaríamos muito de saber como foi sua experiência. Por favor, acesse a plataforma UaiFix para avaliar o serviço prestado pelo profissional.\n\nSua opinião é muito importante para mantermos a qualidade do nosso atendimento!`;
                    await sendWhatsappText(clientPhone, msg);
                }
            }

            await onUpdate();
            onClose();
            alert('Serviço concluído com sucesso!');
        } catch (error: any) {
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const isBudgetReadOnly = ['aprovado', 'executando', 'concluido', 'aguardando_gestor', 'erro'].includes(formData.status);

    const handleSave = async (targetStatus?: string) => {
        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;

            if (formData.planejamentoVisita && formData.planejamentoData) {
                const v = new Date(formData.planejamentoVisita);
                const e = new Date(formData.planejamentoData);
                if (v > e) {
                    alert("A data da Visita Técnica não pode ser posterior à data de Execução Prevista.");
                    setSaving(false);
                    return;
                }
            }

            let finalStatus = targetStatus || formData.status;

            if (targetStatus === 'aguardando_profissional') {
                const hasProf = formData.profissionalUuid || order.profissional || normalizedItem.profissional;
                if (!hasProf) {
                    alert("Atenção: Selecione um Profissional Responsável na aba Geral antes de disparar o orçamento para aprovação.");
                    setSaving(false);
                    return;
                }
                if (!formData.orcamentoPreco || formData.orcamentoPreco <= 0) {
                    alert("Atenção: O orçamento deve possuir um valor de preço calculado (maior que zero) para ser disparado ao profissional.");
                    setSaving(false);
                    return;
                }
                finalStatus = 'aguardando_profissional';
            } else if (!targetStatus) {
                if ((isGestor || isPlanejista) && formData.status === 'pendente') {
                    if (formData.profissionalUuid && formData.planejamentoVisita && formData.planejamentoData) {
                        finalStatus = 'analise';
                    } else {
                        alert("Por favor, preencha o Profissional Responsável, Visita Técnica e Execução Prevista para enviar para orçamento.");
                        setSaving(false);
                        return;
                    }
                } else if ((isGestor || isOrcamentista) && formData.status === 'analise') {
                    if (formData.orcamentoPreco > 0) {
                        finalStatus = 'aguardando_profissional';
                    }
                } else if ((isGestor || isOrcamentista) && (formData.status === 'recusado' || formData.status === 'reprovado')) {
                    const originalHH = order.orcamentoData?.hh || order.orcamentos?.[0]?.hh || 0;
                    const hasHHChanged = Math.abs(originalHH - formData.orcamentoHH) > 0.01;
                    finalStatus = hasHHChanged ? 'aguardando_profissional' : 'aguardando_aprovacao';
                }
            }

            if (targetStatus === 'aguardando_aprovacao') {
                if (!formData.orcamentoPreco || formData.orcamentoPreco <= 0) {
                    alert("Atenção: O chamado só pode ser enviado para aprovação do cliente com o orçamento calculado e preço fechado (maior que zero).");
                    setSaving(false);
                    return;
                }
                finalStatus = 'aguardando_aprovacao';
            } else if (finalStatus === 'aguardando_aprovacao') {
                if (!formData.orcamentoPreco || formData.orcamentoPreco <= 0) {
                    alert("Atenção: O chamado só pode ser enviado para aprovação do cliente com o orçamento calculado e preço fechado (maior que zero).");
                    setSaving(false);
                    return;
                }
            }

            const updatesChave: any = { status: finalStatus };
            if (formData.atividade) {
                updatesChave.atividade = typeof formData.atividade === 'string' ? parseInt(formData.atividade) : formData.atividade;
            }
            if (formData.cidade) {
                updatesChave.cidade = typeof formData.cidade === 'string' ? parseInt(formData.cidade) : formData.cidade;
            }

            if (isProfessional) {
                updatesChave.fotoantes = formData.fotoantes;
                updatesChave.fotodepois = formData.fotodepois;

                const agendaId = order.agenda?.[0]?.id || (order.execucao ? order.id : null);
                if (agendaId) {
                    await supabase.from('agenda').update({ observacoes: formData.agendaObs }).eq('id', agendaId);
                }
            } else if (isGestor || isPlanejista) {
                updatesChave.profissional = formData.profissionalUuid || null;
            }

            const currentGestor = order.gestor_responsavel || order.chaveData?.gestor_responsavel;
            if (isGestor && userUuid && !currentGestor) {
                updatesChave.gestor_responsavel = userUuid;
            }

            await supabase.from('chaves').update(updatesChave).eq('id', ticketId);

            // Atualiza endereço do cliente se for gestor/planejista
            const clientUuid = normalizedItem.cliente || order.cliente || normalizedItem.clienteData?.uuid;
            if (clientUuid && (isGestor || isPlanejista)) {
                const clientUpdates: any = {
                    rua: formData.clienteRua,
                    numero: formData.clienteNumero,
                    bairro: formData.clienteBairro,
                    complemento: formData.clienteComplemento,
                    cep: formData.clienteCep
                };
                if (formData.cidade) {
                    clientUpdates.cidade = typeof formData.cidade === 'string' ? parseInt(formData.cidade) : formData.cidade;
                }
                await supabase.from('users').update(clientUpdates).eq('uuid', clientUuid);
            }

            if (showBudgetForm && (isGestor || isOrcamentista) && !isBudgetReadOnly) {
                const b: any = {
                    chave: ticketId,
                    preco: formData.orcamentoPreco,
                    custofixo: formData.orcamentoCusto,
                    custo_variavel: formData.orcamentoCustoVariavel || 0,
                    itens_materiais: formData.orcamentoItensMateriais || [],
                    itens_servicos: formData.orcamentoItensServicos || [],
                    distancia_km: formData.orcamentoDistanciaKm || 0,
                    custo_km_unitario: formData.orcamentoCustoKmUnitario || 2.50,
                    custo_ferramentas: formData.orcamentoCustoFerramentas || 0,
                    custo_seguro: formData.orcamentoCustoSeguro || 0,
                    custo_overhead: formData.orcamentoCustoOverhead || 0,
                    detalhamento_custos: formData.orcamentoDetalhamentoCustos || {},
                    custo_deslocamento: formData.orcamentoDeslocamento || 0,
                    taxa_plataforma: formData.orcamentoTaxaPlataforma || 0,
                    taxa_pagamento: formData.orcamentoTaxaPagamento || 0,
                    hh: formData.orcamentoHH,
                    imposto: formData.orcamentoImposto,
                    lucro: formData.orcamentoLucro,
                    tipopagmto: formData.orcamentoTipoPgto,
                    parcelas: formData.orcamentoParcelas,
                    tipopagmto_sugerido: formData.orcamentoTipoPgtoSugerido || null,
                    parcelas_sugerido: formData.orcamentoParcelasSugerido,
                    desconto_sugerido: formData.orcamentoDescontoSugerido,
                    justificativa_sugerido: formData.orcamentoJustificativaSugerido || null,
                    observacaocliente: formData.orcamentoObs,
                    notafiscal: formData.orcamentoNotaFiscal,
                    ativo: true
                };

                const budgetId = order.orcamentoData?.id || order.orcamentos?.[0]?.id;
                if (budgetId) {
                    const { error: updateError } = await supabase.from('orcamentos').update(b).eq('id', budgetId);
                    if (updateError) {
                        // Fallback se novas colunas ainda não foram migradas no banco
                        console.warn('Erro ao atualizar orcamento com novos campos, tentando fallback básico:', updateError);
                        const fallbackB = {
                            chave: ticketId,
                            preco: formData.orcamentoPreco,
                            custofixo: formData.orcamentoCusto,
                            hh: formData.orcamentoHH,
                            imposto: formData.orcamentoImposto,
                            lucro: formData.orcamentoLucro,
                            tipopagmto: formData.orcamentoTipoPgto,
                            parcelas: formData.orcamentoParcelas,
                            tipopagmto_sugerido: formData.orcamentoTipoPgtoSugerido || null,
                            parcelas_sugerido: formData.orcamentoParcelasSugerido,
                            desconto_sugerido: formData.orcamentoDescontoSugerido,
                            justificativa_sugerido: formData.orcamentoJustificativaSugerido || null,
                            observacaocliente: formData.orcamentoObs,
                            notafiscal: formData.orcamentoNotaFiscal,
                            ativo: true
                        };
                        await supabase.from('orcamentos').update(fallbackB).eq('id', budgetId);
                    }
                } else {
                    const { error: insertError } = await supabase.from('orcamentos').insert(b);
                    if (insertError) {
                        console.warn('Erro ao inserir orcamento com novos campos, tentando fallback básico:', insertError);
                        const fallbackB = {
                            chave: ticketId,
                            preco: formData.orcamentoPreco,
                            custofixo: formData.orcamentoCusto,
                            hh: formData.orcamentoHH,
                            imposto: formData.orcamentoImposto,
                            lucro: formData.orcamentoLucro,
                            tipopagmto: formData.orcamentoTipoPgto,
                            parcelas: formData.orcamentoParcelas,
                            tipopagmto_sugerido: formData.orcamentoTipoPgtoSugerido || null,
                            parcelas_sugerido: formData.orcamentoParcelasSugerido,
                            desconto_sugerido: formData.orcamentoDescontoSugerido,
                            justificativa_sugerido: formData.orcamentoJustificativaSugerido || null,
                            observacaocliente: formData.orcamentoObs,
                            notafiscal: formData.orcamentoNotaFiscal,
                            ativo: true
                        };
                        await supabase.from('orcamentos').insert(fallbackB);
                    }
                }
            }

            if (isGestor || isPlanejista) {
                const p: any = {
                    chave: ticketId,
                    descricao: formData.planejamentoDesc,
                    recursos: formData.planejamentoRecursos,
                    pagamento: formData.planejamentoPagamento,
                    ativo: true
                };
                if (formData.planejamentoData) p.execucao = new Date(formData.planejamentoData).toISOString();
                if (formData.planejamentoVisita) p.visita = new Date(formData.planejamentoVisita).toISOString(); else p.visita = null;
                p.justificativa_data_diferente = formData.planejamentoJustificativaData || null;

                const planId = order.planejamentoData?.id || order.planejamento?.[0]?.id;
                if (planId) {
                    await supabase.from('planejamento').update(p).eq('id', planId);
                } else {
                    await supabase.from('planejamento').insert(p);
                }
            }

            // WhatsApp Notifications
            const clientPhone = normalizedItem.clienteData?.whatsapp;
            const formatBRDate = (d: string) => {
                if (!d) return '';
                return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            };

            if (clientPhone) {
                if (formData.status === 'pendente' && finalStatus === 'analise') {
                    const profName = availableProfessionals.find(prof => prof.uuid === formData.profissionalUuid)?.nome || 'um de nossos profissionais';
                    let justText = '';
                    if (formData.planejamentoJustificativaData) {
                        justText = `\nJustificativa de Agendamento: ${formData.planejamentoJustificativaData}\n`;
                    }
                    const msg = `Olá, seu chamado foi planejado!\n\nProfissional Alocado: ${profName}\nVisita Técnica: ${formatBRDate(formData.planejamentoVisita)}\nExecução Prevista: ${formatBRDate(formData.planejamentoData)}\n${justText}\nO seu chamado agora foi enviado para o setor de orçamento. Em breve você receberá os valores.`;
                    await sendWhatsappText(clientPhone, msg);
                } else if (finalStatus === 'aguardando_aprovacao') {
                    await sendBudgetButtons(clientPhone, formData, ticketId);
                } else if (formData.status !== 'concluido' && finalStatus === 'concluido') {
                    const msg = `Seu serviço foi concluído com sucesso! ✅\n\nGostaríamos muito de saber como foi sua experiência. Por favor, acesse a plataforma UaiFix para avaliar o serviço prestado pelo profissional.\n\nSua opinião é muito importante para mantermos a qualidade do nosso atendimento!`;
                    await sendWhatsappText(clientPhone, msg);
                }
            }

            if (finalStatus === 'aguardando_profissional' || formData.status === 'pendente' && finalStatus === 'analise') {
                const prof = availableProfessionals.find(p => p.uuid === formData.profissionalUuid) || normalizedItem.profissionalData;
                if (prof) {
                    await notifyProfessionalNewService(normalizedItem, prof, normalizedItem.clienteData);
                }
            }
            await onUpdate();
            onClose();
            const statusMsg = finalStatus !== formData.status ? ` e status atualizado para ${finalStatus.replace('_', ' ')}` : '';
            alert(`Salvo com sucesso${statusMsg}!`);
        } catch (error: any) { alert(error.message); } finally {
            setSaving(false);
        }
    };

    const handleManualNotifyClient = async () => {
        const clientPhone = normalizedItem.clienteData?.whatsapp;
        if (!clientPhone) {
            alert('Cliente não possui WhatsApp cadastrado.');
            return;
        }
        if (!formData.orcamentoPreco || formData.orcamentoPreco <= 0) {
            alert('Atenção: Calcule o orçamento (com preço maior que zero) antes de enviar a proposta ao cliente.');
            return;
        }
        setNotifyingWa(true);
        try {
            const ticketId = String(order.chaveData?.id || order.chave || order.id);
            await sendBudgetButtons(clientPhone, formData, ticketId);
            await supabase.from('chaves').update({ status: 'aguardando_aprovacao' }).eq('id', ticketId);
            setFormData(prev => ({ ...prev, status: 'aguardando_aprovacao' }));
            await onUpdate();
            alert(`Orçamento de R$ ${formData.orcamentoPreco.toFixed(2)} enviado com sucesso para o WhatsApp do cliente!`);
        } catch (err: any) {
            alert(`Erro ao enviar orçamento ao cliente: ${err.message}`);
        } finally {
            setNotifyingWa(false);
        }
    };

    const handleManualNotifyProfessional = async () => {
        const profUuid = formData.profissionalUuid || normalizedItem.profissional || normalizedItem.profissionalData?.uuid;
        const prof = availableProfessionals.find(p => p.uuid === profUuid) || normalizedItem.profissionalData;
        if (!prof) {
            alert('Selecione ou vincule um profissional antes de enviar a notificação.');
            return;
        }
        setNotifyingWa(true);
        try {
            const res = await notifyProfessionalNewService(normalizedItem, prof, normalizedItem.clienteData);
            if (res.success) {
                alert(`Notificação enviada com sucesso para o WhatsApp de ${prof.nome || 'Profissional'}!`);
            } else {
                alert(`Não foi possível enviar: ${res.error}`);
            }
        } catch (err: any) {
            alert(`Erro ao enviar notificação: ${err.message}`);
        } finally {
            setNotifyingWa(false);
        }
    };

    const handleStatusChange = async (newStatus: string) => {
        // Only managers (gestor) can change status freely like this based on the UI
        if (!isGestor && !isOrcamentista && !isPlanejista) return;

        setSaving(true);
        try {
            const ticketId = order.chaveData?.id || order.chave || order.id;
            const updates: any = { status: newStatus };

            const currentGestor = order.gestor_responsavel || order.chaveData?.gestor_responsavel;
            if (isGestor && userUuid && !currentGestor) {
                updates.gestor_responsavel = userUuid;
            }

            await supabase.from('chaves').update(updates).eq('id', ticketId);
            await onUpdate();
        } catch (error: any) {
            console.error('Erro ao atualizar status automaticamente:', error);
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen || !order) return null;

    // Adapt order/editingItem for sub-components
    const normalizedItem: ChamadoExtended = {
        ...order,
        ...order.chaveData,
        geral: order.geral || order.geralData || order.chaveData?.geral,
        clienteData: order.clienteData || order.chaveData?.clienteData,
        profissionalData: order.profissionalData || order.chaveData?.profissionalData,
        orcamentos: order.orcamentos || (order.orcamentoData ? [order.orcamentoData] : []),
        planejamento: order.planejamento || (order.planejamentoData ? [order.planejamentoData] : []),
        agenda: order.agenda || (order.execucao ? [order] : [])
    };

    const isOnlyInitialRequest = Boolean(
        !order.profissional &&
        !order.chaveData?.profissional &&
        (!order.orcamentos || order.orcamentos.length === 0 || (((order.orcamentos[0]?.preco || 0) === 0) && ((order.orcamentos[0]?.custofixo || 0) === 0))) &&
        ['pendente', 'solicitado', 'novo', 'cancelado', 'recusado'].includes((formData.status || order.status || order.chaveData?.status || '').toLowerCase())
    );

    const isOrderHidden = Boolean(order.oculto || order.chaveData?.oculto || normalizedItem.oculto);

    const handleDeleteOrder = async () => {
        const chaveId = order.id || order.chaveData?.id || order.chave;
        if (!chaveId) return;
        setSaving(true);
        try {
            await Promise.all([
                supabase.from('planejamento').delete().eq('chave', chaveId),
                supabase.from('orcamentos').delete().eq('chave', chaveId),
                supabase.from('avaliacoes').delete().eq('chave', chaveId),
                supabase.from('agenda').delete().eq('chave', chaveId)
            ]);
            const { error } = await supabase.from('chaves').delete().eq('id', chaveId);
            if (error) throw error;
            setIsDeleteModalOpen(false);
            await onUpdate();
            onClose();
        } catch (err: any) {
            console.error('Erro ao excluir pedido:', err);
            alert('Erro ao excluir pedido: ' + (err.message || err));
        } finally {
            setSaving(false);
        }
    };

    const handleToggleHideOrder = async () => {
        const chaveId = order.id || order.chaveData?.id || order.chave;
        if (!chaveId) return;
        const nextState = !isOrderHidden;
        setSaving(true);
        try {
            const { error } = await supabase
                .from('chaves')
                .update({ oculto: nextState })
                .eq('id', chaveId);
            if (error) throw error;
            await onUpdate();
            onClose();
        } catch (err: any) {
            console.error('Erro ao alternar ocultação do chamado:', err);
            alert('Erro ao alterar ocultação: ' + (err.message || err));
        } finally {
            setSaving(false);
        }
    };

    const buildOsPrintData = (): OsPrintData => {
        const ticketId = order.chaveData?.id || order.chave || order.id;
        const code = normalizedItem.chaveunica || String(ticketId);
        const plan = normalizedItem.planejamento?.[0] || order.planejamentoData || order.planejamento?.[0];
        const budget = normalizedItem.orcamentos?.[0] || order.orcamentoData || order.orcamentos?.[0];
        const cityName = allCities.find(c => String(c.id) === String(formData.cidade))?.cidade || normalizedItem.clienteData?.cidadeNome || '';

        return {
            codigoOs: code,
            dataEmissao: normalizedItem.created_at || order.created_at,
            status: formData.status || normalizedItem.status || 'Pendente',
            cliente: {
                nome: normalizedItem.clienteData?.nome || order.clienteData?.nome || 'Cliente UAI Fix',
                cpf: normalizedItem.clienteData?.cpf || order.clienteData?.cpf,
                telefone: normalizedItem.clienteData?.whatsapp || order.clienteData?.whatsapp,
                enderecoCompleto: [formData.clienteRua || normalizedItem.clienteData?.rua, formData.clienteNumero || normalizedItem.clienteData?.numero].filter(Boolean).join(', ') || normalizedItem.clienteData?.rua || '',
                bairro: formData.clienteBairro || normalizedItem.clienteData?.bairro,
                cidade: cityName,
                cep: formData.clienteCep || normalizedItem.clienteData?.cep,
                complemento: formData.clienteComplemento || normalizedItem.clienteData?.complemento
            },
            profissional: {
                nome: normalizedItem.profissionalData?.nome || availableProfessionals.find(p => p.uuid === formData.profissionalUuid)?.nome || 'Profissional UAI Fix',
                telefone: normalizedItem.profissionalData?.whatsapp || '',
                especialidade: normalizedItem.geral?.nome || 'Manutenção'
            },
            servico: {
                categoria: normalizedItem.geral?.nome || 'Serviço Geral',
                descricaoPedido: formData.planejamentoDesc || plan?.descricao || '',
                recursosAlocados: formData.planejamentoRecursos || plan?.recursos || [],
                dataExecucao: formData.planejamentoData || plan?.execucao || ''
            },
            financeiro: {
                precoTotal: formData.orcamentoPreco || budget?.preco || 0,
                formaPagamento: formData.orcamentoTipoPgto || budget?.tipopagmto || 'PIX',
                parcelas: formData.orcamentoParcelas || budget?.parcelas || 1,
                notaFiscal: formData.orcamentoNotaFiscal || budget?.notafiscal || false,
                observacoes: formData.orcamentoObs || budget?.observacaocliente || ''
            },
            execucao: {
                fotoAntes: formData.fotoantes || normalizedItem.fotoantes || [],
                fotoDepois: formData.fotodepois || normalizedItem.fotodepois || [],
                relatoProblema: formData.relato_problema || normalizedItem.relato_problema
            },
            assinatura: {
                assinaturaUrl: (order.fina_assinatura || order.assinatura || normalizedItem.fina_assinatura || normalizedItem.assinatura) || undefined,
                cpfAssinante: normalizedItem.clienteData?.cpf || undefined,
                timestamp: normalizedItem.updated_at || undefined
            }
        };
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
                    <div>
                        <h3 className="font-black text-gray-900 text-lg leading-tight">
                            {isPlanejista || (isGestor && formData.status === 'pendente') ? 'Planejamento - ' :
                                isOrcamentista || (isGestor && formData.status !== 'pendente') ? 'Orçamento - ' : ''}
                            {normalizedItem.geral?.nome}
                        </h3>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="bg-gray-100 text-gray-900 px-2.5 py-1 rounded-md text-[10px] font-black font-mono flex items-center border border-gray-200" title="Código do Pedido / Chamado Principal">
                                <Hash size={10} className="mr-1 opacity-50" /> Pedido: #{normalizedItem.chaveunica}
                            </span>
                            {(() => {
                                const originCfg = getOriginBadgeConfig(normalizedItem.origem || order.clienteData?.origem);
                                return (
                                    <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold border flex items-center gap-1 ${originCfg.badgeBg}`} title={`Canal de Origem: ${originCfg.label}`}>
                                        <span>{originCfg.icon}</span>
                                        <span>{originCfg.label}</span>
                                    </span>
                                );
                            })()}
                            {normalizedItem.chave_vinculada_codigo && (
                                <span
                                    className="bg-blue-50 text-blue-600 px-2.5 py-1 rounded-md text-[10px] font-black font-mono flex items-center border border-blue-200"
                                    title="Serviço Vinculado (Origem/Substituição)"
                                >
                                    <Link2 size={10} className="mr-1 text-blue-600" /> Vinculado: #{normalizedItem.chave_vinculada_codigo}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {!isProfessional && (
                            <button
                                type="button"
                                onClick={() => setIsPrintModalOpen(true)}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs border border-blue-200 transition-all shadow-xs active:scale-95"
                                title="Visualizar e Imprimir Ordem de Serviço em A4"
                            >
                                <Printer size={14} />
                                <span className="hidden sm:inline">Imprimir OS</span>
                            </button>
                        )}

                        {(isGestor || isPlanejista || isOrcamentista) && (
                            <>
                                {normalizedItem.clienteData?.whatsapp && (
                                    <button
                                        type="button"
                                        onClick={handleManualNotifyClient}
                                        disabled={notifyingWa || !formData.orcamentoPreco || formData.orcamentoPreco <= 0}
                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs border border-blue-200 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                                        title="Enviar proposta de orçamento com botões interativos no WhatsApp do cliente"
                                    >
                                        {notifyingWa ? <Loader2 className="animate-spin" size={14} /> : <Send size={14} />}
                                        <span className="hidden sm:inline">Enviar ao Cliente</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={handleManualNotifyProfessional}
                                    disabled={notifyingWa}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs border border-emerald-200 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                                    title="Enviar notificação no WhatsApp do profissional"
                                >
                                    {notifyingWa ? <Loader2 className="animate-spin" size={14} /> : <MessageSquare size={14} />}
                                    <span className="hidden sm:inline">Notificar Profissional</span>
                                </button>
                            </>
                        )}
                        <button onClick={onClose} className="p-2 bg-gray-50 rounded-full text-gray-400 hover:bg-gray-100 transition-colors"><X size={20} /></button>
                    </div>
                </div>

                <div className="flex border-b border-gray-100 bg-white overflow-x-auto no-scrollbar h-14 shrink-0">
                    {(['status', 'consumidor', 'profissional'] as const).map(tab => (
                        <button key={tab} onClick={() => setModalSubTab(tab)} className={`flex-1 min-w-[80px] h-full flex flex-col items-center justify-center transition-all relative group`}>
                            <span className={`text-[10px] font-black uppercase tracking-widest leading-none ${modalSubTab === tab ? 'text-ios-blue' : 'text-gray-400'}`}>{tab === 'status' ? 'Geral' : tab}</span>
                            {modalSubTab === tab && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-ios-blue rounded-t-full" />}
                        </button>
                    ))}
                </div>

                <div className="p-6 overflow-y-auto space-y-6 flex-1 no-scrollbar bg-white">
                    {modalSubTab === 'status' && (
                        <div className="space-y-6 animate-in fade-in duration-300">
                            <StatusSection
                                formData={formData}
                                setFormData={setFormData}
                                isGestor={isGestor}
                                isOrcamentista={isOrcamentista}
                                isPlanejista={isPlanejista}
                                isProfessional={isProfessional}
                                editingItem={normalizedItem}
                                setShowBudgetForm={setShowBudgetForm}
                                onStatusChange={handleStatusChange}
                            />

                            {(isOrcamentista || (isGestor && formData.status !== 'pendente')) && (
                                <PaymentInfoSection
                                    editingItem={normalizedItem}
                                    installments={extractInstallments(normalizedItem.planejamento?.[0]?.descricao)}
                                />
                            )}

                            {(isPlanejista || (isGestor && formData.status === 'pendente')) && (
                                <FlexibilitySection
                                    flexibility={extractFlexibility(normalizedItem.planejamento?.[0]?.descricao)}
                                />
                            )}

                            <PlanningSection
                                formData={formData}
                                setFormData={setFormData}
                                availableProfessionals={availableProfessionals}
                                allServices={allServices}
                                allCities={allCities}
                                onAtividadeCidadeChange={handleAtividadeCidadeChange}
                                onCepLookup={(cep) => fetchCepData(cep, formData.atividade)}
                                isGestor={isGestor}
                                isPlanejista={isPlanejista}
                                hasLinkedService={!!normalizedItem.chave_vinculada_codigo}
                            />

                            <BudgetSection
                                formData={formData}
                                setFormData={setFormData}
                                showBudgetForm={showBudgetForm}
                                isReadOnly={isBudgetReadOnly}
                            />

                            {normalizedItem.avaliacao && (
                                <div className="bg-green-50 p-6 rounded-[2.5rem] border border-green-100 space-y-4 shadow-sm animate-in fade-in zoom-in duration-500">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="p-2 bg-green-500 text-white rounded-xl shadow-lg">
                                                <Star size={16} fill="currentColor" />
                                            </div>
                                            <h4 className="text-[10px] font-black uppercase tracking-widest text-green-900 leading-none">Avaliação do Cliente</h4>
                                        </div>
                                        <div className="flex gap-1">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <Star
                                                    key={star}
                                                    size={14}
                                                    className={star <= normalizedItem.avaliacao!.nota ? 'text-green-500' : 'text-green-200'}
                                                    fill={star <= normalizedItem.avaliacao!.nota ? 'currentColor' : 'none'}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                    <div className="bg-white/80 p-4 rounded-2xl border border-green-100/50 text-sm font-bold text-green-900 italic leading-relaxed shadow-inner">
                                        "{normalizedItem.avaliacao?.comentario || "O cliente não deixou um comentário."}"
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {modalSubTab === 'consumidor' && (
                        <ConsumerTab
                            editingItem={normalizedItem}
                            extractOriginalDesc={extractOriginalDesc}
                            isMediaVideo={isMediaVideo}
                        />
                    )}

                    {modalSubTab === 'profissional' && (
                        <ProfessionalTab
                            formData={formData}
                            setFormData={setFormData}
                            saving={saving}
                            editingItem={normalizedItem}
                            isMediaVideo={isMediaVideo}
                            isReadOnly={isGestor || isPlanejista}
                        />
                    )}
                </div>

                <div className="p-6 border-t border-gray-100 bg-gray-50 mt-auto flex flex-wrap sm:flex-nowrap gap-3 items-center">
                    <button onClick={onClose} className="px-6 py-4 bg-white border border-gray-200 text-gray-600 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 hover:bg-gray-100 shadow-xs">Voltar</button>

                    {(isGestor || isPlanejista || userRole === 'admin') && (
                        isOnlyInitialRequest ? (
                            <button
                                type="button"
                                onClick={() => setIsDeleteModalOpen(true)}
                                disabled={saving}
                                className="px-4 py-4 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 font-black text-xs uppercase tracking-wider border border-red-200 transition-all flex items-center gap-1.5 active:scale-95 shadow-xs"
                                title="Excluir este pedido inicial permanentemente da base de dados"
                            >
                                <Trash2 size={16} />
                                <span className="hidden sm:inline">Excluir Pedido</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleToggleHideOrder}
                                disabled={saving}
                                className={`px-4 py-4 rounded-2xl font-black text-xs uppercase tracking-wider border transition-all flex items-center gap-1.5 active:scale-95 shadow-xs ${isOrderHidden
                                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                                        : 'bg-white hover:bg-gray-100 text-gray-600 border-gray-200'
                                    }`}
                                title={isOrderHidden ? "Restaurar visibilidade no painel" : "Ocultar este chamado do painel principal"}
                            >
                                {isOrderHidden ? <><Eye size={16} /><span className="hidden sm:inline">Desocultar</span></> : <><EyeOff size={16} /><span className="hidden sm:inline">Ocultar Chamado</span></>}
                            </button>
                        )
                    )}

                    {isProfessional && formData.status === 'aguardando_profissional' ? (
                        <>
                            <button
                                onClick={handleReject}
                                disabled={saving}
                                className="flex-1 bg-red-50 text-red-600 border border-red-100 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex justify-center items-center gap-2"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <span>Recusar</span>}
                            </button>
                            <button
                                onClick={handleAccept}
                                disabled={saving}
                                className="flex-[2] bg-emerald-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <span>Aceitar Tarefa</span>}
                            </button>
                        </>
                    ) : isProfessional && formData.status === 'aguardando_aprovacao' ? (
                        <>
                            <button
                                onClick={() => setIsProblemModalOpen(true)}
                                disabled={saving}
                                className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex justify-center items-center gap-2 shadow-xs"
                            >
                                <AlertTriangle size={16} /><span>Relatar Problema</span>
                            </button>
                            <button
                                disabled
                                className="flex-[2] bg-[#D4E2DC] text-[#4B685A] py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex justify-center items-center gap-2 cursor-not-allowed shadow-none"
                            >
                                <CheckCircle2 size={18} /><span>Aguardando Cliente</span>
                            </button>
                        </>
                    ) : isProfessional && formData.status === 'aprovado' ? (
                        <>
                            <button
                                onClick={() => setIsProblemModalOpen(true)}
                                disabled={saving}
                                className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex justify-center items-center gap-2 shadow-xs"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <><AlertTriangle size={16} /><span>Relatar Problema</span></>}
                            </button>
                            <button
                                onClick={handleStartExecution}
                                disabled={saving}
                                className="flex-[2] bg-ios-blue hover:bg-blue-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <><Play size={18} /><span>Iniciar Execução</span></>}
                            </button>
                        </>
                    ) : isProfessional && formData.status === 'executando' ? (
                        <>
                            <button
                                onClick={() => setIsProblemModalOpen(true)}
                                disabled={saving}
                                className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex justify-center items-center gap-2 shadow-xs"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <><AlertTriangle size={16} /><span>Relatar Problema</span></>}
                            </button>
                            <button
                                onClick={handleFinishTask}
                                disabled={saving || formData.fotoantes.length === 0 || formData.fotodepois.length === 0 || !formData.agendaObs || formData.agendaObs.trim().length < 5}
                                className="flex-[2] bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-30 disabled:grayscale-[0.5] disabled:cursor-not-allowed"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <><CheckCircle2 size={18} /><span>Finalizar Tarefa</span></>}
                            </button>
                        </>
                    ) : (isGestor || isAdmin) && formData.status === 'aguardando_gestor' ? (
                        <>
                            <button
                                onClick={handleRelatarProblema}
                                disabled={saving}
                                className="flex-1 bg-red-50 text-red-600 border border-red-100 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex justify-center items-center gap-2"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <span>Relatar Problema</span>}
                            </button>
                            <button
                                onClick={() => handleGestorFinalize('concluido')}
                                disabled={saving}
                                className="flex-[2] bg-emerald-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <span>Concluir Revisão</span>}
                            </button>
                        </>
                    ) : (isGestor || isAdmin) && formData.status === 'erro' ? (
                        <>
                            <button
                                onClick={() => setIsCancelModalOpen(true)}
                                disabled={saving}
                                className="flex-1 bg-red-50 text-red-600 border border-red-100 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex justify-center items-center gap-2"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <span>Cancelar Serviço</span>}
                            </button>
                            <button
                                onClick={() => handleGestorFinalize('concluido_from_erro')}
                                disabled={saving || !formData.solucao_problema || formData.solucao_problema.trim().length < 5}
                                className="flex-[2] bg-emerald-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-30 disabled:grayscale-[0.5] disabled:cursor-not-allowed"
                            >
                                {saving ? <Loader2 className="animate-spin" size={18} /> : <><CheckCircle2 size={18} /><span>Concluir Serviço</span></>}
                            </button>
                        </>
                    ) : isProfessional && formData.status === 'aguardando_gestor' ? (
                        <button disabled className="flex-[2] bg-gray-200 text-gray-500 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex justify-center items-center gap-2 cursor-not-allowed">
                            <CheckCircle2 size={18} /><span>Aguardando Gestor</span>
                        </button>
                    ) : formData.status === 'concluido' ? (
                        <button disabled className="flex-[2] bg-gray-200 text-gray-400 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex justify-center items-center gap-2 cursor-not-allowed">
                            <CheckCircle2 size={18} /><span>Concluído</span>
                        </button>
                    ) : !isAdmin ? (
                        <button disabled className="flex-[2] bg-gray-100 text-gray-400 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex justify-center items-center gap-2 cursor-not-allowed">
                            <span>Aguardando Andamento</span>
                        </button>
                    ) : (
                        <div className="flex-[2] flex flex-wrap sm:flex-nowrap gap-2">
                            {/* Botão Secundário: Salvar Rascunho / Alterações */}
                            <button
                                onClick={() => handleSave()}
                                disabled={saving}
                                className="flex-1 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 flex justify-center items-center gap-2 shadow-xs cursor-pointer"
                            >
                                {saving ? <Loader2 className="animate-spin" size={16} /> : <><Save size={16} /><span>Salvar Rascunho</span></>}
                            </button>

                            {/* Botão: Enviar Orçamento para o Cliente */}
                            <button
                                onClick={() => handleSave('aguardando_aprovacao')}
                                disabled={saving || !formData.orcamentoPreco || formData.orcamentoPreco <= 0}
                                className="flex-[1.2] bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                                title="Salvar e enviar proposta de orçamento com botões interativos para o WhatsApp do cliente"
                            >
                                {saving ? (
                                    <Loader2 className="animate-spin" size={16} />
                                ) : (
                                    <>
                                        <Send size={16} />
                                        <span>
                                            {formData.status === 'aguardando_aprovacao'
                                                ? 'Reenviar ao Cliente'
                                                : 'Enviar ao Cliente'}
                                        </span>
                                    </>
                                )}
                            </button>

                            {/* Botão Principal: Disparar para o Profissional Aprovar */}
                            <button
                                onClick={() => handleSave('aguardando_profissional')}
                                disabled={saving}
                                className="flex-[1.2] bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                                {saving ? (
                                    <Loader2 className="animate-spin" size={16} />
                                ) : (
                                    <>
                                        <Send size={16} />
                                        <span>
                                            {formData.status === 'aguardando_profissional'
                                                ? 'Reenviar ao Profissional'
                                                : 'Disparar para o Profissional'}
                                        </span>
                                    </>
                                )}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {isProblemModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl flex flex-col p-6 space-y-4">
                        <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                            <h3 className="font-black text-gray-900 text-lg">Relatar Problema</h3>
                            <button onClick={() => setIsProblemModalOpen(false)} className="p-2 bg-gray-50 rounded-full text-gray-400 hover:bg-gray-100"><X size={20} /></button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Foto do Problema (Opcional)</label>
                                {problemPhotoUrl ? (
                                    <div className="relative aspect-video rounded-xl overflow-hidden border border-gray-200">
                                        <img src={problemPhotoUrl} alt="Problema" className="w-full h-full object-cover" />
                                        <button onClick={() => setProblemPhotoUrl(null)} className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full shadow-lg">
                                            <X size={12} />
                                        </button>
                                    </div>
                                ) : (
                                    <label className="aspect-video bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-gray-100 transition-all">
                                        {problemUploading ? (
                                            <Loader2 className="animate-spin text-ios-blue" size={24} />
                                        ) : (
                                            <>
                                                <Camera size={24} className="text-gray-300 mb-1" />
                                                <span className="text-[9px] font-black text-gray-400 uppercase tracking-tight">Adicionar Foto</span>
                                            </>
                                        )}
                                        <input type="file" className="hidden" accept="image/*" onChange={handleFileUploadProblem} disabled={problemUploading} />
                                    </label>
                                )}
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Descrição do Problema (Obrigatório)</label>
                                <textarea
                                    value={problemDesc}
                                    onChange={(e) => setProblemDesc(e.target.value)}
                                    placeholder="Descreva o problema encontrado..."
                                    className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm font-medium text-gray-900 outline-none focus:border-red-400 focus:ring-1 focus:ring-red-400 min-h-[100px] resize-none"
                                />
                            </div>
                        </div>

                        <div className="flex gap-2 pt-2">
                            <button onClick={() => setIsProblemModalOpen(false)} className="flex-1 bg-gray-100 text-gray-600 py-3 rounded-xl font-black text-xs uppercase">Cancelar</button>
                            <button
                                onClick={handleProfessionalRelatarProblema}
                                disabled={saving || !problemDesc || problemDesc.trim().length < 5 || problemUploading}
                                className="flex-[2] bg-red-600 text-white py-3 rounded-xl font-black text-xs uppercase shadow-lg shadow-red-200 flex justify-center items-center gap-2 disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="animate-spin" size={16} /> : 'Enviar Problema'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isCancelModalOpen && (
                <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl flex flex-col p-6 space-y-5 border border-gray-100">
                        <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                            <h3 className="font-black text-gray-900 text-lg">Cancelar Serviço</h3>
                            <button onClick={() => { setIsCancelModalOpen(false); setCancelInputCode(''); }} className="p-2 bg-gray-50 rounded-full text-gray-400 hover:bg-gray-100"><X size={20} /></button>
                        </div>

                        <div className="bg-amber-50 border border-amber-200/60 p-4 rounded-2xl space-y-2">
                            <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest leading-none">Código Único do Serviço</p>
                            <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-amber-200">
                                <span className="font-mono font-black text-lg text-gray-900 tracking-wider">#{normalizedItem?.chaveunica || order.chaveunica}</span>
                                <button
                                    onClick={handleCopyCode}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 text-amber-800 rounded-lg text-xs font-black uppercase tracking-wider hover:bg-amber-200 transition-all active:scale-95"
                                >
                                    {codeCopied ? <><Check size={14} className="text-green-600" /> Copiado!</> : <><Copy size={14} /> Copiar</>}
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">
                                Digite o código único para confirmar
                            </label>
                            <input
                                type="text"
                                value={cancelInputCode}
                                onChange={(e) => setCancelInputCode(e.target.value)}
                                placeholder={`Digite ${normalizedItem?.chaveunica || order.chaveunica}...`}
                                className="w-full bg-white border border-gray-200 rounded-xl p-3.5 text-sm font-mono font-bold text-gray-900 outline-none focus:border-red-400 focus:ring-1 focus:ring-red-400 placeholder-gray-300"
                            />
                        </div>

                        <div className="pt-2 flex flex-col gap-2.5">
                            <div className="flex gap-3">
                                <button
                                    onClick={handleGestorCancelService}
                                    disabled={saving || cancelInputCode.trim().toUpperCase() !== (normalizedItem?.chaveunica || order.chaveunica || '').trim().toUpperCase()}
                                    className="flex-1 bg-red-600 text-white py-3.5 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-red-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-30 disabled:grayscale-[0.5] disabled:cursor-not-allowed"
                                >
                                    {saving ? <Loader2 className="animate-spin" size={16} /> : <span>Cancelar Serviço</span>}
                                </button>

                                <button
                                    onClick={handleGestorOpenLinkedService}
                                    disabled={saving || cancelInputCode.trim().toUpperCase() !== (normalizedItem?.chaveunica || order.chaveunica || '').trim().toUpperCase()}
                                    className="flex-1 bg-ios-blue text-white py-3.5 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-blue-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-30 disabled:grayscale-[0.5] disabled:cursor-not-allowed"
                                >
                                    {saving ? <Loader2 className="animate-spin" size={16} /> : <span>Abrir Serviço Vinculado</span>}
                                </button>
                            </div>

                            <button
                                onClick={() => { setIsCancelModalOpen(false); setCancelInputCode(''); }}
                                className="w-full bg-gray-100 text-gray-600 py-3.5 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all active:scale-95"
                            >
                                Voltar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isDeleteModalOpen && (
                <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl flex flex-col p-6 space-y-5 border border-gray-100">
                        <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2 text-red-600">
                                <Trash2 size={20} />
                                <h3 className="font-black text-gray-900 text-lg">Excluir Pedido</h3>
                            </div>
                            <button onClick={() => { setIsDeleteModalOpen(false); setDeleteInputCode(''); }} className="p-2 bg-gray-50 rounded-full text-gray-400 hover:bg-gray-100"><X size={20} /></button>
                        </div>

                        <div className="bg-red-50 border border-red-200/60 p-4 rounded-2xl space-y-2">
                            <p className="text-xs font-bold text-red-800 leading-relaxed">
                                Este item é apenas um <span className="font-black">pedido inicial</span> e ainda não possui profissional atribuído nem orçamento preenchido.
                            </p>
                            <p className="text-[11px] text-red-600">
                                Ao confirmar, este pedido será <span className="font-black">excluído permanentemente</span> da base de dados.
                            </p>
                        </div>

                        <div className="pt-2 flex gap-3">
                            <button
                                onClick={() => { setIsDeleteModalOpen(false); setDeleteInputCode(''); }}
                                className="flex-1 bg-gray-100 text-gray-700 py-3.5 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all active:scale-95"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleDeleteOrder}
                                disabled={saving}
                                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3.5 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-red-200 flex justify-center items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {saving ? <Loader2 className="animate-spin" size={16} /> : <><Trash2 size={16} /><span>Confirmar Exclusão</span></>}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {!isProfessional && (
                <PrintOsModal
                    isOpen={isPrintModalOpen}
                    onClose={() => setIsPrintModalOpen(false)}
                    osData={buildOsPrintData()}
                />
            )}
        </div>
    );
};

export default ProfessionalOrderModal;
