// MUI
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Paper from '@mui/material/Paper';
import { surface } from '../styles/surfaces';

interface Props {
  title: React.ReactNode;
  content: React.ReactNode;
}

// Centered floating card for gate, notice and farewell screens.
const UtilityCard = ({ title, content }: Props) => (
  <Container sx={{ textAlign: 'center', px: { xs: 0, sm: 2 } }}>
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 'calc(100dvh - var(--shell-top) - var(--shell-bottom))',
      }}
    >
      <Paper elevation={0} sx={[surface, { flexGrow: 1, maxWidth: 550, p: { xs: 2, sm: 3 } }]}>
        <Stack sx={{ alignItems: 'center', gap: 2, my: { xs: 2, sm: 4 } }}>
          <Typography variant="h4" component="h1" sx={{ mb: 2, fontWeight: 700, fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {title}
          </Typography>
          <Box sx={{ typography: 'body1', color: 'text.secondary' }}>{content}</Box>
        </Stack>
      </Paper>
    </Box>
  </Container>
);

export default UtilityCard;
