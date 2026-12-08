import { Button, Stack, Typography } from "@mui/material";
import ConnectWalletButton from "./ConnectWalletButton";
import UtilityCard from "./UtilityCard";
import { ACCENT_GRADIENT } from "../styles/surfaces";

export const ConnectGate = () => (
  <UtilityCard
    title="Connect your wallet"
    content={
      <Stack sx={{ alignItems: "center", gap: 3 }}>
        <Typography>To continue using the app you need to have a valid membership!</Typography>
        <ConnectWalletButton />
      </Stack>
    }
  />
);

export const PurchaseGate = ({ onPurchase }: { onPurchase: () => void }) => (
  <UtilityCard
    title="Before accessing our service..."
    content={
      <Stack sx={{ alignItems: "center", gap: 2 }}>
        <Typography>You currently don't have a membership!</Typography>
        <Typography>To be able to connect to a peer, you need to purchase a Skypier subscription.</Typography>
        <Button
          variant="contained"
          size="large"
          onClick={onPurchase}
          sx={{ mt: 2, px: 4, color: "#fff", background: ACCENT_GRADIENT }}
        >
          Purchase subscription!
        </Button>
      </Stack>
    }
  />
);
