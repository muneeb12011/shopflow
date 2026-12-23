import { getGetCartQueryKey, useAddToCart, type Product } from "@shopflow/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useNotice } from "@/components/notice";
import { throwIntoBag } from "@/lib/motion";

export function useAddToBag() {
  const queryClient = useQueryClient();
  const notify = useNotice();
  const mutation = useAddToCart();

  const add = (product: Product, quantity: number, photo: Element | null) => {
    mutation.mutate(
      { data: { productId: product.id, quantity } },
      {
        onSuccess: (cart) => {
          throwIntoBag(photo);
          photo?.querySelector("[data-cloth]")?.dispatchEvent(new Event("cloth:drop"));
          queryClient.setQueryData(getGetCartQueryKey(), cart);
        },
        onError: () => notify(`${product.name} didn't make it into your bag. Try again.`),
      },
    );
  };

  return { add, isPending: mutation.isPending };
}
