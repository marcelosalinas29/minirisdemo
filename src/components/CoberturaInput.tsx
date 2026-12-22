import { useEffect, useId, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { useCoberturas } from '@/lib/coberturas';

type Props = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'list'> & { value: string; onValue: (v: string) => void };

/** Obra social con la lista oficial. Al salir del casillero corrige el nombre; si no lo conoce, lo deja como está. */
const CoberturaInput = ({ value, onValue, onBlur, ...rest }: Props) => {
  const id = useId();
  const { coberturas, cargar, oficial } = useCoberturas();
  useEffect(() => { void cargar(); }, [cargar]);
  return (
    <>
      <Input {...rest} value={value} list={id} autoComplete="off" onChange={(e) => onValue(e.target.value)}
        onBlur={(e) => { const o = oficial(value); if (o !== value) onValue(o); onBlur?.(e); }} />
      <datalist id={id}>{coberturas.filter((c) => c.activo).map((c) => <option key={c.id} value={c.nombre} />)}</datalist>
    </>
  );
};

export default CoberturaInput;
