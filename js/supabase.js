import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configurado = /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_ANON_KEY !== 'COLE_AQUI';

// Sem configuração, o cliente fica nulo e as telas mostram como configurar.
export const supabase = configurado ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
