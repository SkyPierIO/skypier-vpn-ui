// MUI
import { Stack, Typography } from "@mui/material";

// WAGMI
import { useAccount } from 'wagmi'

// COMPONENTS
import SkypierRouter from './SkypierRouter';
import ConnectWalletButton from './ConnectWalletButton';
import UtilityCard from './UtilityCard';


export default function Login() {

    const account = useAccount();

    return (
        <>
            {account.status === 'connected' ? <SkypierRouter/> : 
                <UtilityCard
                    title={<img src="/logo.svg" alt="Skypier" height="75" />}
                    content={
                        <Stack sx={{ alignItems: 'center', gap: 3 }}>
                            <Typography variant="h6">
                                Please connect your wallet to be able to use the app.
                            </Typography>
                            <ConnectWalletButton />
                        </Stack>
                    }
                />
            }
        </>
    );
}