ALTER TABLE "products" ADD COLUMN "restocked_at" timestamp with time zone;--> statement-breakpoint
-- Trigger: marca automáticamente cuándo un producto agotado vuelve a tener inventario
CREATE OR REPLACE FUNCTION public.products_track_restock() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.stock > 0 AND COALESCE(OLD.stock, 0) <= 0 THEN
    NEW.restocked_at := now();
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS products_restock ON public.products;
--> statement-breakpoint
CREATE TRIGGER products_restock BEFORE UPDATE OF stock ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_track_restock();
