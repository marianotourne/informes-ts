import type { AlimentosResultados, NutricionResultados } from "@/lib/zodSchemas";

export interface Client {
  id: string; // UUID
  name: string; // Razón social
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}


export interface Profile {
  id: string; // UUID, same as auth.users.id
  nombre: string;
  rol: "interno" | "externo";
}

// Fila de list_externos(): perfil externo + email de auth.users
export interface Externo {
  id: string;
  nombre: string;
  email: string;
  created_at: string;
}

// Fila de client_users: qué clientes ve cada usuario externo
export interface ClientUser {
  client_id: string;
  user_id: string;
}

export type ReportType = "agua" | "alimentos" | "nutricion";

export interface Report {
    id: string;
    client_id: string;
    report_type_id: number;
    report_number: string;
    date: string;
    sample_name?: string;
    sample_origin?: string;
    observations?: string;
    pdf_url?: string;
    created_at: string;
    created_by?: string | null; // profiles.id of the user who registered it
  }
  
  export interface ReportWater {
    report_id: string;
  
    // Número
    numero_laboratorio?: number;
    numero_propio?: number;
  
    // Remitente
    remitente_direccion?: string;
    fecha_recepcion?: string;     // date ISO
    fecha_inicio?: string;        // date ISO
    detalle?: string;
  
    // Resultados
    aerobias?: string;
    bacterias?: string;
    coliformes?: string;
    escherichia?: string;
    pseudomona?: string;
  
    // Conclusiones
    fecha_informe?: string;
    persona?: string;
    resultado?: string;
  
    updated_at: string;
  }

  export interface ReportFood {
    report_id: string;

    // Número
    numero_laboratorio?: number;
    numero_propio?: number;

    // Remitente
    remitente_direccion?: string;
    fecha_recepcion?: string;     // date ISO
    fecha_inicio?: string;        // date ISO
    detalle?: string;
    marca_comercial?: string;
    matriz?: string;

    // Resultados: jsonb with the same shape as the form (may miss keys)
    resultados?: Partial<AlimentosResultados> | null;

    // Conclusiones
    fecha_informe?: string;       // date ISO
    observaciones?: string;

    updated_at: string;
  }

  export interface ReportAnimalNutrition {
    report_id: string;

    // Número
    numero_laboratorio?: number;
    numero_propio?: number;

    // Solicitante
    orden?: number;
    fecha_recepcion?: string;     // date ISO
    tipo_muestra?: string;
    detalle?: string;

    // Resultados: jsonb with the same shape as the form (may miss keys)
    resultados?: Partial<NutricionResultados> | null;

    // Conclusiones
    fecha_informe?: string;       // date ISO
    observaciones?: string;

    updated_at: string;
  }

export type FullWaterReport = { type: "agua"; report: Report; water: ReportWater };
export type FullFoodReport = { type: "alimentos"; report: Report; food: ReportFood };
export type FullNutritionReport = {
  type: "nutricion";
  report: Report;
  nutrition: ReportAnimalNutrition;
};

export type FullReport =
  | FullWaterReport
  | FullFoodReport
  | FullNutritionReport;

// Resultado de la función SQL dashboard_stats(desde, hasta) (supabase/dashboard_stats.sql)
export interface DashboardStats {
  anio: number; // año de los gráficos por mes (el de "desde")
  desde: string;
  hasta: string;
  anios: number[];
  total: number;
  total_anterior_mismo_periodo: number;
  clientes_atendidos: number;
  por_tipo: Array<{ report_type_id: number; cantidad: number }>;
  por_mes: Array<{
    mes: number; // 1-12
    agua: number;
    alimentos: number;
    nutricion: number;
    total: number;
    total_anterior: number;
  }>;
  ranking_clientes: Array<{
    client_id: string;
    nombre: string;
    cantidad: number;
    puesto: number; // 1 = más informes; el cliente filtrado puede venir fuera del top 10
  }>;
  demora: {
    promedio: number | null; // días
    mediana: number | null;
    informes: number;
    por_tipo: Array<{ report_type_id: number; promedio: number; informes: number }>;
  };
  por_usuario: Array<{
    user_id: string | null; // null = informes sin usuario registrado
    nombre: string;
    cantidad: number;
  }>;
}
