import { Resultado } from "./Resultado";
import { Persona } from "./Persona";
import { FechaInforme } from "./FechaInforme";

export function Conclusiones() {
  return (
    <section className="mb-6">
      <h2 className="text-2xl font-bold mb-4 text-gray-800 dark:text-gray-200">
        Conclusiones
      </h2>
      <div className="space-y-4">
        <Resultado />
        <Persona />
        <FechaInforme />
      </div>
    </section>
  );
}

