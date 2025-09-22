import React, { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { BrowserRouter, Routes, Route, Link as RouterLink, useNavigate, useParams, Navigate } from 'react-router-dom';
import axios from 'axios';
import ReactFlow, { ReactFlowProvider, useNodesState, useEdgesState, addEdge, Background, Controls, MiniMap, Handle, Position } from 'reactflow';
import 'reactflow/dist/style.css';
import {
  ChakraProvider, Box, Button, Input, Text, Heading, VStack, HStack, Spinner, useToast, Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody, ModalCloseButton, Tag, useDisclosure, Link, Flex, Spacer, Select
} from '@chakra-ui/react';
import { extendTheme } from '@chakra-ui/react';
import { FiMessageSquare, FiSend, FiBot, FiGitBranch, FiLogIn, FiLogOut, FiBarChart2, FiPlus, FiEdit2 } from 'react-icons/fi';

// --- CONFIGURAÇÃO ---
const theme = extendTheme({
  styles: { global: { body: { bg: 'gray.800', color: 'white' } } },
});

// --- CONTEXTO DE AUTENTICAÇÃO ---
const AuthContext = createContext(null);
const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('authToken'));
  const [loading, setLoading] = useState(true);

  // !!! MUITO IMPORTANTE: COLOQUE A URL DO SEU BACKEND ONLINE AQUI !!!
  axios.defaults.baseURL = 'https://lead-tracker-api.vercel.app/api';

  useEffect(() => {
    if (token) {
      localStorage.setItem('authToken', token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      localStorage.removeItem('authToken');
      delete axios.defaults.headers.common['Authorization'];
    }
    setLoading(false);
  }, [token]);

  const loginAction = async (email, password) => {
    const response = await axios.post('/sellers/login', { email, password });
    setToken(response.data.token);
  };
  const registerAction = async (name, email, password) => {
    await axios.post('/sellers/register', { name, email, password });
    await loginAction(email, password);
  };
  const logoutAction = () => setToken(null);
  const value = { token, login: loginAction, register: registerAction, logout: logoutAction };

  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
};
const useAuth = () => useContext(AuthContext);
const ProtectedRoute = ({ children }) => useAuth().token ? children : <Navigate to="/login" replace />;
const AuthRoutes = ({ children }) => useAuth().token ? <Navigate to="/" replace /> : children;

// --- COMPONENTES DE UI ---
const Sidebar = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const SidebarButton = ({ icon, children, to }) => (
    <Link as={RouterLink} to={to} _hover={{ textDecoration: 'none' }}>
      <Button leftIcon={React.createElement(icon)} justifyContent="start" w="100%" variant="ghost" _hover={{ bg: 'gray.700' }}>{children}</Button>
    </Link>
  );
  return (
    <VStack as="nav" p={4} spacing={2} align="stretch" bg="gray.900" h="100vh" w="250px" borderRight="1px" borderColor="gray.700">
      <Heading size="md" textAlign="center" my={4}>Gerenciador</Heading>
      <SidebarButton icon={FiBarChart2} to="/">Dashboard</SidebarButton>
      <SidebarButton icon={FiBot} to="/bots">Bots</SidebarButton>
      <SidebarButton icon={FiGitBranch} to="/flows">Fluxos</SidebarButton>
      <SidebarButton icon={FiSend} to="/dispatches">Disparos</SidebarButton>
      <SidebarButton icon={FiMessageSquare} to="/live-chat">Chat ao Vivo</SidebarButton>
      <Spacer />
      <Button leftIcon={<FiLogOut />} onClick={() => { logout(); navigate('/login'); }} colorScheme="red" variant="outline">Sair</Button>
    </VStack>
  );
};
const MainLayout = ({ children }) => (
  <Flex h="100vh" w="100vw"><Sidebar /><Box as="main" p={8} flex="1" h="100vh" overflowY="auto">{children}</Box></Flex>
);

// --- PÁGINAS DA APLICAÇÃO ---
const LoginPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      isLogin ? await login(email, password) : await register(name, email, password);
      navigate('/');
    } catch (error) {
      toast({ title: "Falha na autenticação", description: error.response?.data?.message || "Não foi possível conectar.", status: "error", duration: 5000, isClosable: true, position: 'top-right' });
    } finally { setLoading(false); }
  };
  return (
    <Flex h="100vh" justify="center" align="center">
      <VStack as="form" onSubmit={handleSubmit} spacing={4} p={8} bg="gray.700" borderRadius="md" boxShadow="lg" minW="400px">
        <Heading>{isLogin ? "Acessar Plataforma" : "Criar Conta"}</Heading>
        {!isLogin && (<Input placeholder="Seu Nome" value={name} onChange={(e) => setName(e.target.value)} isRequired />)}
        <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} isRequired />
        <Input type="password" placeholder="Senha" value={password} onChange={(e) => setPassword(e.target.value)} isRequired />
        <Button type="submit" isLoading={loading} colorScheme="blue" w="100%">{isLogin ? "Entrar" : "Cadastrar"}</Button>
        <Button variant="link" onClick={() => setIsLogin(!isLogin)}>{isLogin ? "Não tem uma conta? Cadastre-se" : "Já tem uma conta? Faça login"}</Button>
      </VStack>
    </Flex>
  );
};

const BotsPage = () => {
    const [bots, setBots] = useState([]);
    const [botName, setBotName] = useState('');
    const [loading, setLoading] = useState(true);
    const { isOpen, onOpen, onClose } = useDisclosure();
    const toast = useToast();

    const fetchBots = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axios.get('/dashboard/data');
            setBots(response.data.bots);
        } catch (error) {
            toast({ title: "Erro ao buscar bots", status: "error" });
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => { fetchBots(); }, [fetchBots]);

    const handleAddBot = async () => {
        if(!botName) return;
        try {
            await axios.post('/bots', { bot_name: botName });
            toast({ title: "Bot adicionado!", status: "success" });
            onClose(); setBotName(''); fetchBots();
        } catch (error) { toast({ title: "Erro ao adicionar bot", description: error.response?.data?.message, status: "error" }); }
    };

    return (
        <VStack align="start" spacing={6}>
            <HStack w="100%" justify="space-between"><Heading>Meus Bots</Heading><Button colorScheme="blue" leftIcon={<FiPlus />} onClick={onOpen}>Adicionar Bot</Button></HStack>
            {loading ? <Spinner /> : (
              bots.length > 0 ? bots.map(bot => (
                  <HStack key={bot.id} p={4} bg="gray.700" borderRadius="md" w="100%" justify="space-between">
                      <Text fontWeight="bold">{bot.bot_name}</Text><Button colorScheme="red" variant="outline" size="sm">Remover</Button>
                  </HStack>
              )) : <Text color="gray.400">Clique em "Adicionar Bot" para começar.</Text>
            )}
            <Modal isOpen={isOpen} onClose={onClose} isCentered>
                <ModalOverlay /><ModalContent bg="gray.700"><ModalHeader>Adicionar Novo Bot</ModalHeader><ModalCloseButton />
                    <ModalBody><Input placeholder="Nome do Bot (Ex: Bot de Vendas)" value={botName} onChange={e => setBotName(e.target.value)} /></ModalBody>
                    <ModalFooter><Button variant="ghost" mr={3} onClick={onClose}>Cancelar</Button><Button colorScheme="blue" onClick={handleAddBot}>Salvar</Button></ModalFooter>
                </ModalContent>
            </Modal>
        </VStack>
    );
};

// PÁGINA DE FLUXOS (NOVA E FUNCIONAL)
const FlowsPage = () => {
    const [flows, setFlows] = useState([]);
    const [bots, setBots] = useState([]);
    const [loading, setLoading] = useState(true);
    const { isOpen, onOpen, onClose } = useDisclosure();
    const toast = useToast();
    const navigate = useNavigate();

    const [newFlowName, setNewFlowName] = useState('');
    const [selectedBotId, setSelectedBotId] = useState('');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [flowsRes, dataRes] = await Promise.all([
                axios.get('/flows'),
                axios.get('/dashboard/data')
            ]);
            setFlows(flowsRes.data);
            setBots(dataRes.data.bots);
            if (dataRes.data.bots.length > 0) {
                setSelectedBotId(dataRes.data.bots[0].id);
            }
        } catch (error) { toast({ title: "Erro ao buscar dados", status: "error" }); }
        finally { setLoading(false); }
    }, [toast]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handleCreateFlow = async () => {
        if (!newFlowName || !selectedBotId) {
            toast({ title: "Preencha todos os campos", status: "warning" }); return;
        }
        try {
            const response = await axios.post('/flows', { name: newFlowName, botId: selectedBotId });
            toast({ title: "Fluxo criado com sucesso!", status: "success" });
            navigate(`/flows/edit/${response.data.id}`);
        } catch (error) { toast({ title: "Erro ao criar fluxo", status: "error" }); }
    };

    return (
        <VStack align="start" spacing={6}>
            <HStack w="100%" justify="space-between">
                <Heading>Meus Fluxos</Heading>
                <Button colorScheme="blue" leftIcon={<FiPlus />} onClick={onOpen} isDisabled={bots.length === 0}>
                    {bots.length === 0 ? "Adicione um bot primeiro" : "Criar Novo Fluxo"}
                </Button>
            </HStack>
            {loading ? <Spinner /> : (
                flows.length > 0 ? flows.map(flow => {
                    const bot = bots.find(b => b.id === flow.bot_id);
                    return (
                      <HStack key={flow.id} p={4} bg="gray.700" borderRadius="md" w="100%" justify="space-between">
                          <Box>
                              <Text fontWeight="bold">{flow.name}</Text>
                              <Tag size="sm" colorScheme="cyan" mt={1}>{bot ? bot.bot_name : 'Bot desconhecido'}</Tag>
                          </Box>
                          <Button leftIcon={<FiEdit2/>} colorScheme="green" onClick={() => navigate(`/flows/edit/${flow.id}`)}>Editar</Button>
                      </HStack>
                    )
                }) : <Text color="gray.400">Você ainda não criou nenhum fluxo.</Text>
            )}
            <Modal isOpen={isOpen} onClose={onClose} isCentered>
                <ModalOverlay />
                <ModalContent bg="gray.700">
                    <ModalHeader>Criar Novo Fluxo</ModalHeader><ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4}>
                            <Input placeholder="Nome do Fluxo (Ex: Boas Vindas)" value={newFlowName} onChange={e => setNewFlowName(e.target.value)} />
                            <Select value={selectedBotId} onChange={e => setSelectedBotId(e.target.value)}>
                                {bots.map(bot => <option key={bot.id} value={bot.id} style={{backgroundColor: '#2D3748'}}>{bot.bot_name}</option>)}
                            </Select>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onClose}>Cancelar</Button>
                        <Button colorScheme="blue" onClick={handleCreateFlow}>Criar e Editar Fluxo</Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </VStack>
    );
};

const FlowBuilderPage = () => {
    const { flowId } = useParams();
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [flowName, setFlowName] = useState('Carregando...');
    const toast = useToast();
    const onConnect = useCallback((params) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

    useEffect(() => {
        const fetchFlow = async () => {
            try {
                const response = await axios.get(`/flows/${flowId}`);
                const flowData = response.data;
                setFlowName(flowData.name);
                setNodes(flowData.nodes);
                setEdges(flowData.edges);
            } catch (e) {
                toast({ title: "Erro ao carregar fluxo", status: "error" });
            }
        };
        fetchFlow();
    }, [flowId]);

    // O Flow Builder vai aqui
    return (
        <Box w="100%" h="calc(100vh - 64px)" bg="gray.900" position="relative">
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                fitView
            >
                <Background />
                <Controls />
                <MiniMap />
            </ReactFlow>
        </Box>
    );
};


const PlaceholderPage = ({ title }) => <Heading>{title}</Heading>;
const LiveChatPage = () => <Heading>Chat ao Vivo</Heading>;
const DispatchesPage = () => <Heading>Disparos em Massa</Heading>;

// --- APLICAÇÃO PRINCIPAL ---
function App() {
  return (
    <ChakraProvider theme={theme}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<AuthRoutes><LoginPage /></AuthRoutes>} />
            <Route path="/*" element={
              <ProtectedRoute>
                <MainLayout>
                  <Routes>
                    <Route index element={<PlaceholderPage title="Dashboard"/>} />
                    <Route path="bots" element={<BotsPage />} />
                    <Route path="flows" element={<FlowsPage />} />
                    <Route path="flows/edit/:flowId" element={<ReactFlowProvider><FlowBuilderPage /></ReactFlowProvider>} />
                    <Route path="dispatches" element={<DispatchesPage />} />
                    <Route path="live-chat" element={<LiveChatPage />} />
                    <Route path="*" element={<Navigate to="/" />} />
                  </Routes>
                </MainLayout>
              </ProtectedRoute>
            } />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ChakraProvider>
  );
}

export default App;
