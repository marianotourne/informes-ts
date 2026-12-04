// import type { Bacterias } from "@/components/reports/agua/Bacterias";
import { z } from "zod";
import { todayString } from "@/hooks/useDate";

// Fecha requerida (YYYY-MM-DD) que no puede ser posterior a hoy.
// Las fechas YYYY-MM-DD se pueden comparar como strings.
const fechaHastaHoy = (requerida: string) =>
  z
    .string()
    .min(1, requerida)
    .refine((v) => v <= todayString(), "La fecha no puede ser posterior a hoy");

type FechasInforme = {
  remitente: { fechaRecepcion: string; fechaInicio?: string };
  conclusiones: { fechaInforme: string };
};

// "" si el valor no es una fecha cargada (el check puede correr con datos inválidos)
const fecha = (v: unknown) => (typeof v === "string" ? v : "");

// Orden de las fechas: recepción <= inicio <= informe (sin inicio: recepción <= informe).
// `when` hace que se valide aunque otros campos del form tengan errores; solo
// compara fechas ya cargadas, las vacías las marca su propio campo.
const validarOrdenFechas = <S extends z.ZodType<FechasInforme, FechasInforme>>(
  schema: S,
): S =>
  schema
    .refine(
      (d: FechasInforme) => {
        const recepcion = fecha(d?.remitente?.fechaRecepcion);
        const inicio = fecha(d?.remitente?.fechaInicio);
        return !recepcion || !inicio || inicio >= recepcion;
      },
      {
        path: ["remitente", "fechaInicio"],
        message: "La fecha de inicio no puede ser anterior a la de recepción",
        when: () => true,
      },
    )
    .refine(
      (d: FechasInforme) => {
        const anterior =
          fecha(d?.remitente?.fechaInicio) ||
          fecha(d?.remitente?.fechaRecepcion);
        const informe = fecha(d?.conclusiones?.fechaInforme);
        return !anterior || !informe || informe >= anterior;
      },
      {
        path: ["conclusiones", "fechaInforme"],
        message:
          "La fecha de informe no puede ser anterior a las de recepción e inicio",
        when: () => true,
      },
    );

export const clientSchema = z.object({
  name: z.string().trim().min(1, "La razón social es obligatoria"),
  phone: z.string().trim(),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, {
      message: "El correo electrónico no es válido",
    }),
  address: z.string().trim(),
});

export type ClientFormData = z.infer<typeof clientSchema>;

// Envío de un informe por mail. "para" acepta varias direcciones separadas por coma o punto y coma
export const reportEmailSchema = z.object({
  para: z
    .string()
    .trim()
    .min(1, "Ingresá al menos un destinatario")
    .refine(
      (v) =>
        v
          .split(/[,;]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .every((s) => z.email().safeParse(s).success),
      { message: "Algún correo electrónico no es válido" },
    ),
  asunto: z.string().trim().min(1, "El asunto es obligatorio"),
  cuerpo: z.string(),
});

export type ReportEmailFormData = z.infer<typeof reportEmailSchema>;

export const loginSchema = z.object({
  email: z.string().email("Ingresá un email válido"),
  password: z.string().min(6, "La contraseña tiene que tener al menos 6 caracteres"),
});

export type LoginFormData = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email("Ingresá un email válido"),
});

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z.string().min(6, "La contraseña tiene que tener al menos 6 caracteres"),
    confirmacion: z.string(),
  })
  .refine((data) => data.password === data.confirmacion, {
    message: "Las contraseñas no coinciden",
    path: ["confirmacion"],
  });

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

// Registro desde el login. No hay campo de rol: el trigger de profiles crea a todos como 'externo'
export const signUpSchema = z
  .object({
    nombre: z.string().trim().min(1, "Ingresá tu nombre y apellido"),
    email: z.string().email("Ingresá un email válido"),
    password: z.string().min(6, "La contraseña tiene que tener al menos 6 caracteres"),
    confirmacion: z.string(),
  })
  .refine((data) => data.password === data.confirmacion, {
    message: "Las contraseñas no coinciden",
    path: ["confirmacion"],
  });

export type SignUpFormData = z.infer<typeof signUpSchema>;

const aguaReportBase = z.object({
  numero: z.object({
    laboratorio: z.number().int("Debe ser un número entero").min(1, "Debe ser un número positivo"),
    propio: z.number().int("Debe ser un número entero").min(1, "Debe ser un número positivo"),
  }),
  remitente: z.object({
    id: z.string().uuid(),
    direccion: z.string().optional(),
    fechaRecepcion: fechaHastaHoy("La fecha de recepción es requerida"),
    fechaInicio: fechaHastaHoy("La fecha de inicio es requerida"),
    detalle: z.string().min(1, "El detalle es requerido"),
  }),
  resultados: z.object({
    aerobias: z.string().optional(),
    bacterias: z.string().optional(),
    coliformes: z.string().optional(),
    escherichia: z.string().optional(),
    pseudomona: z.string().optional(),
  }),
  conclusiones: z.object({
    resultado: z.string().optional(),
    persona: z.string().optional(),
    fechaInforme: fechaHastaHoy("La fecha de informe es requerida"),
  }),
});

export const aguaReportSchema = validarOrdenFechas(aguaReportBase);

// Free-form analyses (name + single result), stored as a list inside the
// `resultados` jsonb. Rows exist only once added, so they need a name and a result.
const nombreAnalisis = z.string().trim().min(1, "Cargá el nombre del análisis");

const otroAnalisisSchema = (valor: z.ZodOptional<z.ZodNumber>) =>
  z.object({
    nombre: nombreAnalisis,
    valor: valor.refine((v) => v !== undefined, "Cargá el resultado"),
  });

// Microbial count: either base x 10^exponente, or "< 10" / "< 1x10²" (never both),
// or a free text result that excludes all of the above. The unit applies to all three.
// A count left completely empty means the analysis was not performed.
const recuentoFields = {
  base: z.number().positive("Debe ser positivo").optional(),
  exponente: z.number().int("Debe ser entero").min(1, "Mínimo 1").max(10, "Máximo 10").optional(),
  menor10: z.boolean(),
  unidad: z.string(), // "g" | "ml"
  texto: z.string().trim(),
};

type Recuento = {
  base?: number;
  exponente?: number;
  menor10: boolean;
  menor1?: boolean;
  unidad: string;
  texto: string;
};

const validarRecuento = (r: Recuento, ctx: z.RefinementCtx) => {
  const esMenor = r.menor10 || !!r.menor1;
  const tieneValor = r.base !== undefined || r.exponente !== undefined;

  if (r.texto) {
    if (esMenor || tieneValor) {
      ctx.addIssue({
        code: "custom",
        path: ["texto"],
        message: "Con texto no se cargan base, exponente, < 10 ni < 1x10²",
      });
    }
    if (!r.unidad) {
      ctx.addIssue({ code: "custom", path: ["unidad"], message: "Elegí la unidad" });
    }
    return;
  }
  if (r.menor10 && r.menor1) {
    ctx.addIssue({ code: "custom", path: ["menor10"], message: "Elegí solo una opción: < 10 o < 1x10²" });
  }
  if (esMenor && tieneValor) {
    ctx.addIssue({ code: "custom", path: ["base"], message: "Con < 10 o < 1x10² no se cargan base ni exponente" });
  } else if (tieneValor && (r.base === undefined || r.exponente === undefined)) {
    ctx.addIssue({ code: "custom", path: ["base"], message: "Cargá base y exponente" });
  }
  if ((esMenor || tieneValor) && !r.unidad) {
    ctx.addIssue({ code: "custom", path: ["unidad"], message: "Elegí la unidad" });
  }
};

const recuentoSchema = z.object(recuentoFields).superRefine(validarRecuento);

// Same as recuentoSchema, plus the "< 1x10²" option
const recuentoMenor1Schema = z
  .object({ ...recuentoFields, menor1: z.boolean() })
  .superRefine(validarRecuento);

// Free-form count added by the user (name + count). Unlike the fixed counts it
// only exists once added, so it needs a result.
const otroRecuentoSchema = z
  .object({ nombre: nombreAnalisis, ...recuentoFields })
  .superRefine((r, ctx) => {
    if (!r.texto && !r.menor10 && r.base === undefined && r.exponente === undefined) {
      ctx.addIssue({ code: "custom", path: ["base"], message: "Cargá el resultado" });
    }
    validarRecuento(r, ctx);
  });

const alimentosReportBase = z.object({
  numero: z.object({
    laboratorio: z.number().int("Debe ser un número entero").min(1, "Debe ser un número positivo"),
    propio: z.number().int("Debe ser un número entero").min(1, "Debe ser un número positivo"),
  }),
  remitente: z.object({
    id: z.string().uuid(),
    direccion: z.string().optional(),
    fechaRecepcion: fechaHastaHoy("La fecha de recepción es requerida"),
    fechaInicio: fechaHastaHoy("La fecha de inicio es requerida"),
    detalle: z.string().min(1, "El detalle es requerido"),
    marcaComercial: z.string(),
    matriz: z.string(),
  }),
  resultados: z.object({
    aerobias: recuentoSchema,
    coliformesTotales: recuentoSchema,
    coliformesTermotolerantes: recuentoSchema,
    estafilococo: recuentoMenor1Schema,
    bacterias: recuentoSchema,
    sulfito: recuentoSchema,
    escherichia: recuentoSchema,
    mohos: recuentoMenor1Schema,
    salmonella: z
      .object({
        base: z.number().positive().optional(), // 25 | 50
        presencia: z.string(), // "Presencia" | "Ausencia"
        unidad: z.string(), // "g" | "ml"
      })
      .superRefine((s, ctx) => {
        if (s.presencia && (s.base === undefined || !s.unidad)) {
          ctx.addIssue({ code: "custom", path: ["base"], message: "Elegí la cantidad y la unidad" });
        }
      }),
    humedad: z.number().min(0, "Mínimo 0").max(100, "Máximo 100").optional(),
    ph: z.number().min(2, "Mínimo 2").max(8, "Máximo 8").optional(),
    gradosbrics: z.number().min(0, "Mínimo 0").max(100, "Máximo 100").optional(),
    otros: z.array(otroAnalisisSchema(z.number().optional())),
    otrosRecuentos: z.array(otroRecuentoSchema),
  }),
  conclusiones: z.object({
    fechaInforme: fechaHastaHoy("La fecha de informe es requerida"),
    observaciones: z.string(),
  }),
});

export const alimentosReportSchema = validarOrdenFechas(alimentosReportBase);

// Nutrition results are optional percentages; an empty value means "not analyzed".
// The whole `resultados` object is saved as jsonb, with the same shape as the form.
const porcentaje = z.number().min(0, "Mínimo 0").max(100, "Máximo 100").optional();

// "Sobre sustancia" pair: as received (tal cual) and on dry matter (seca)
const talCualSecaSchema = z.object({
  talCual: porcentaje,
  seca: porcentaje,
});

const otroSobreSustanciaSchema = z
  .object({ nombre: nombreAnalisis, talCual: porcentaje, seca: porcentaje })
  .refine((o) => o.talCual !== undefined || o.seca !== undefined, {
    path: ["talCual"],
    message: "Cargá al menos un resultado",
  });

const nutricionReportBase = z.object({
  numero: z.object({
    laboratorio: z.number().int("Debe ser un número entero").min(1, "Debe ser un número positivo"),
    propio: z.number().int("Debe ser un número entero").min(1, "Debe ser un número positivo"),
  }),
  remitente: z.object({
    id: z.string().uuid(),
    orden: z
      .number({ error: "El número de orden es requerido" })
      .int("Debe ser un número entero")
      .min(1, "Debe ser un número positivo"),
    fechaRecepcion: fechaHastaHoy("La fecha de recepción es requerida"),
    tipo: z.string().min(1, "El tipo de muestra es requerido"),
    detalle: z.string().min(1, "El detalle es requerido"),
  }),
  resultados: z.object({
    humedad: talCualSecaSchema,
    materiaSeca: talCualSecaSchema,
    proteinaBruta: talCualSecaSchema,
    fdn: talCualSecaSchema,
    fda: talCualSecaSchema,
    nitrogeno: talCualSecaSchema,
    extractoEtereo: talCualSecaSchema,
    digestibilidad: porcentaje,
    energiaMetabolica: porcentaje,
    ph: z.number().min(0, "Mínimo 0").max(14, "Máximo 14").optional(),
    proteinaVerdadera: porcentaje,
    nnp: porcentaje,
    actividadUreasica: z.object({
      muestra: porcentaje,
      testigo: porcentaje,
    }),
    otrosSobreSustancia: z.array(otroSobreSustanciaSchema),
    otros: z.array(otroAnalisisSchema(porcentaje)),
  }),
  conclusiones: z.object({
    fechaInforme: fechaHastaHoy("La fecha de informe es requerida"),
    observaciones: z.string(),
  }),
});

export const nutricionReportSchema = validarOrdenFechas(nutricionReportBase);

export type AguaReportFormData = z.infer<typeof aguaReportSchema>;
export type AlimentosReportFormData = z.infer<typeof alimentosReportSchema>;
// Stored as-is in report_food.resultados (jsonb)
export type AlimentosResultados = AlimentosReportFormData["resultados"];
export type NutricionReportFormData = z.infer<typeof nutricionReportSchema>;
// Stored as-is in report_animal_nutrition.resultados (jsonb)
export type NutricionResultados = NutricionReportFormData["resultados"];
