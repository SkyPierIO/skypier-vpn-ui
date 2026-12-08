import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';

import LinkedInIcon from '@mui/icons-material/LinkedIn';
import XIcon from '@mui/icons-material/X';
import GitHubIcon from '@mui/icons-material/GitHub';

// Components 
import UtilityCard from "../components/UtilityCard";

const Goodbye = () => {


  const c = () => {
    return(
      <>
        <Typography sx={{ mb: 4 }}>
          Thank you for using Skypier.
          Please come back soon.
        </Typography>
        <Stack direction="row" useFlexGap spacing={1.5} sx={{ justifyContent: "center", flexWrap: "wrap" }}>
          <Button href="https://x.com/SkypierIO" target='blank' variant='outlined' startIcon={<XIcon />}>
            Twitter/X
          </Button>
          <Button href="https://github.com/SkypierIO" target='blank' variant='outlined' startIcon={<GitHubIcon />}>
            GitHub
          </Button>
          <Button href="https://www.linkedin.com/company/skypier/about/" target='blank' variant='outlined' startIcon={<LinkedInIcon />}>
            LinkedIn
          </Button>
        </Stack>
      </>
    );
  }

  return (
    <UtilityCard title="👋 Goodbye!" content={c()}></UtilityCard>
  );
};
export default Goodbye;
